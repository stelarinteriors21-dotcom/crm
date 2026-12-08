"use server";

import prisma from "@/lib/prisma";
import { getCurrentUser } from "./authActions";
import { revalidatePath } from "next/cache";
import { isAwsConfigured, getS3PresignedUploadUrl } from "@/lib/s3Storage";
import { getEffectivePipelineStage } from "@/lib/constants";
import { triggerWhatsAppTemplateForLeadStatus } from "@/lib/whatsappTemplates";

export async function updateCallNote(callId: string, notes: string) {
  const user = await getCurrentUser();
  if (!user) return { error: "Unauthorized" };

  try {
    await prisma.callLog.update({
      where: { id: callId },
      data: { notes }
    });
    revalidatePath("/calls");
    revalidatePath("/leads");
    return { success: true };
  } catch (error: any) {
    console.error("Failed to update call note:", error);
    return { success: false, error: error.message };
  }
}

export async function handleConnectedCallAutomations(leadId: string, duration: number, userId?: string) {
  try {
    const lead = await prisma.lead.findUnique({
      where: { id: leadId },
      select: { id: true, organizationId: true, status: true, callStatus: true, customFields: true, escalationLevel: true }
    });
    if (!lead) return;

    const cf = (lead.customFields as any) || {};
    const currentStage = getEffectivePipelineStage(lead);
    const oldCallStatus = lead.callStatus || "Not Called";
    const hasFollowUpScheduled = !!cf.followUpDate || !!cf.isManualFollowUp || !!cf.isTaskFollowUp || !!cf.staleFollowUpReason || !!cf.isAutoFollowUp || oldCallStatus.toLowerCase() === "follow up";

    // Clear follow-up & stale tracking data since a successful connected call occurred
    if (hasFollowUpScheduled) {
      delete cf.followUpDate;
      delete cf.isManualFollowUp;
      delete cf.isTaskFollowUp;
      delete cf.staleConvertingAlert;
      delete cf.isAutoFollowUp;
      delete cf.staleFollowUpReason;
      delete cf.stalePreviousStatus;
      delete cf.staleConvertingTriggeredAt;
      cf.lastFollowUpCompletedAt = new Date().toISOString();
    }

    if (cf.inactivity48hAlert) {
      delete cf.inactivity48hAlert;
      delete cf.inactivity48hTriggeredAt;
      delete cf.last48hInactivityEmailedAt;
    }

    // Separate Deal Stage vs Call Status:
    // Connected calls always set callStatus -> "Contacted".
    // If Pipeline Stage is still pre-contact ("Fresh", "NEW", "PENDING", "RNR", "follow up"),
    // advance it to "Contacted". Never overwrite deeper milestones (Site Visit, Quotation, Won, etc.).
    const preContactStages = new Set(["fresh", "new", "pending", "rnr", "follow up", "followup"]);
    const nextStage = preContactStages.has((currentStage || "").trim().toLowerCase()) ? "Contacted" : currentStage;
    const stageChanged = nextStage !== lead.status;

    await prisma.lead.update({
      where: { id: leadId },
      data: {
        callStatus: "Contacted",
        ...(stageChanged ? { status: nextStage } : {}),
        customFields: {
          ...cf,
          ...(oldCallStatus !== "Contacted" ? { callStatusChangedAt: new Date().toISOString() } : {}),
          ...(stageChanged ? { statusChangedAt: new Date().toISOString() } : {})
        },
        ...(lead.escalationLevel === 2 ? { escalationLevel: 0 } : {})
      }
    });

    // Complete any pending follow-up / callback tasks for this lead
    await prisma.task.updateMany({
      where: {
        leadId,
        isCompleted: false,
        OR: [
          { title: { contains: 'Follow up', mode: 'insensitive' } },
          { title: { contains: 'Follow-up', mode: 'insensitive' } },
          { title: { contains: 'Call back', mode: 'insensitive' } },
          { title: { contains: 'Call scheduled', mode: 'insensitive' } }
        ]
      },
      data: { isCompleted: true }
    });

    await triggerWhatsAppTemplateForLeadStatus({
      leadId,
      organizationId: lead.organizationId,
      status: stageChanged ? nextStage : undefined,
      previousStatus: lead.status,
      callStatus: "Contacted",
      previousCallStatus: oldCallStatus,
    });

    try {
      revalidatePath('/leads');
      revalidatePath(`/leads/${leadId}`);
      revalidatePath('/dashboard');
      revalidatePath('/calls');
    } catch (e) {}
  } catch (err) {
    console.error('Error running connected call automations:', err);
  }
}

export async function logManualCall(leadId: string, durationMin: number, notes: string) {
  const user = await getCurrentUser();
  if (!user) return { error: 'Unauthorized' };
  try {
    await prisma.callLog.create({
      data: { leadId, userId: user.id, duration: durationMin * 60, notes, recordingUrl: null }
    });

    if (durationMin > 0) {
      await handleConnectedCallAutomations(leadId, durationMin * 60, user.id);
    } else {
      const lead = await prisma.lead.findUnique({
        where: { id: leadId },
        select: { customFields: true, escalationLevel: true }
      });
      if (lead) {
        const cf = (lead.customFields as any) || {};
        if (cf.inactivity48hAlert) {
          delete cf.inactivity48hAlert;
          await prisma.lead.update({
            where: { id: leadId },
            data: {
              customFields: cf,
              ...(lead.escalationLevel === 2 ? { escalationLevel: 0 } : {})
            }
          });
        }
      }
    }

    revalidatePath('/leads');
    revalidatePath('/dashboard');
    return { success: true };
  } catch(e: any) {
    return { error: e.message };
  }
}

/**
 * Creates a signed upload URL for uploading call recordings directly to Supabase Storage.
 * Bypasses Vercel's 4.5MB serverless payload limit, supporting recordings up to 50MB.
 */
export async function getRecordingUploadUrl(leadId: string, originalFilename?: string) {
  try {
    const currentUser = await getCurrentUser();
    let callerName = currentUser?.name || null;
    let isSiteVisitor = currentUser?.role === "SITE_VISITOR";

    if (!callerName) {
      const lead = await prisma.lead.findUnique({
        where: { id: leadId },
        include: { assignedTo: { select: { name: true, role: true } } }
      });
      callerName = lead?.assignedTo?.name || "general";
      isSiteVisitor = lead?.assignedTo?.role === "SITE_VISITOR";
    }

    const userFolder = callerName.toLowerCase().trim().replace(/[^a-z0-9_-]/g, '_');
    const categoryFolder = isSiteVisitor ? "site-visits" : "recordings";

    let ext = "mp3";
    if (originalFilename) {
      const match = originalFilename.match(/\.([a-zA-Z0-9]+)$/);
      if (match) ext = match[1].toLowerCase();
    }
    const cleanFilename = `${categoryFolder}/${userFolder}/call_${leadId}_${Date.now()}.${ext}`;

    // 1. Upload directly to AWS S3 (designated cloud storage)
    if (isAwsConfigured) {
      const s3Res = await getS3PresignedUploadUrl(cleanFilename, `audio/${ext === "mp3" ? "mpeg" : ext}`);
      if (s3Res.success && s3Res.signedUrl) {
        return {
          success: true,
          signedUrl: s3Res.signedUrl,
          publicUrl: s3Res.publicUrl,
          filename: cleanFilename
        };
      }
      throw new Error(`AWS S3 error: ${s3Res.error || "Failed to generate presigned upload URL"}`);
    }

    return { success: false, useFallback: true };
  } catch (error: any) {
    console.error("getRecordingUploadUrl error:", error);
    return { success: false, error: error.message };
  }
}

/**
 * Attaches a cloud-stored recording URL directly to a call log.
 */
export async function attachRecordingToCall(callId: string, recordingUrl: string, duration?: number) {
  try {
    const call = await prisma.callLog.update({
      where: { id: callId },
      data: {
        recordingUrl,
        ...(duration && duration > 0 ? { duration } : {})
      }
    });

    if (call.leadId) {
      await handleConnectedCallAutomations(call.leadId, call.duration || 1, call.userId);
    }

    revalidatePath("/calls");
    revalidatePath("/leads");
    revalidatePath(`/leads/${call.leadId}`);
    return { success: true, callLog: call };
  } catch (error: any) {
    console.error("attachRecordingToCall error:", error);
    return { success: false, error: error.message };
  }
}

