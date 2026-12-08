"use server";

import prisma from "@/lib/prisma";
import { getCurrentUser } from "@/app/actions/authActions";
import { revalidatePath } from "next/cache";
import {
  DEFAULT_TEMPLATE_CONFIG,
  MetaSyncedTemplate,
  StatusTemplateRule,
  TemplateVariableMapping,
  WHATSAPP_TEMPLATE_CONFIG_KEY,
  WhatsAppTemplateAutomationConfig,
  dispatchMetaTemplateToLead,
  extractTemplateVariables,
  extractWhatsAppTemplateConfig,
} from "@/lib/whatsappTemplates";
import { WHATSAPP_24H_WINDOW_MS } from "@/lib/whatsappWindow";

export interface WhatsAppApiConfig {
  provider: "META_CLOUD_API" | "COMPANION_WEB" | "UNCONFIGURED";
  phoneNumberId: string;
  wabaId: string;
  accessToken: string;
  businessPhoneNumber: string;
  webhookUrl: string;
  verifyToken: string;
  isConnected: boolean;
  connectedAt?: string;
  lastTestedStatus?: string;
}

const DEFAULT_CONFIG: WhatsAppApiConfig = {
  provider: "UNCONFIGURED",
  phoneNumberId: "",
  wabaId: "",
  accessToken: "",
  businessPhoneNumber: "",
  webhookUrl: "/api/webhooks/whatsapp",
  verifyToken: "stelar_whatsapp_secure_2026",
  isConnected: false
};

/**
 * Get WhatsApp API configuration for the organization
 */
export async function getWhatsAppApiConfig(): Promise<WhatsAppApiConfig> {
  try {
    const user = await getCurrentUser();
    if (!user || !user.organizationId) {
      return DEFAULT_CONFIG;
    }

    const org = await prisma.organization.findUnique({
      where: { id: user.organizationId },
      select: { customFieldLabels: true }
    });

    const labels = (org?.customFieldLabels as any) || {};
    const config = labels.whatsAppApiConfig;

    if (config) {
      return {
        ...DEFAULT_CONFIG,
        ...config
      };
    }

    return DEFAULT_CONFIG;
  } catch (err) {
    console.error("Failed to get WhatsApp API config:", err);
    return DEFAULT_CONFIG;
  }
}

/**
 * Save WhatsApp API configuration
 */
export async function saveWhatsAppApiConfig(
  config: Partial<WhatsAppApiConfig>
): Promise<{ success: boolean; config?: WhatsAppApiConfig; error?: string }> {
  try {
    const user = await getCurrentUser();
    if (!user || !user.organizationId) {
      return { success: false, error: "Unauthorized" };
    }

    const org = await prisma.organization.findUnique({
      where: { id: user.organizationId }
    });

    const currentLabels = (org?.customFieldLabels as any) || {};
    const existingConfig = currentLabels.whatsAppApiConfig || DEFAULT_CONFIG;

    const updatedConfig: WhatsAppApiConfig = {
      ...existingConfig,
      ...config,
      isConnected: Boolean(config.phoneNumberId && config.accessToken)
    };

    if (updatedConfig.isConnected && !updatedConfig.connectedAt) {
      updatedConfig.connectedAt = new Date().toISOString();
    }

    await prisma.organization.update({
      where: { id: user.organizationId },
      data: {
        customFieldLabels: {
          ...currentLabels,
          whatsAppApiConfig: updatedConfig
        }
      }
    });

    revalidatePath("/whatsapp");
    return { success: true, config: updatedConfig };
  } catch (err: any) {
    console.error("Failed to save WhatsApp config:", err);
    return { success: false, error: err.message || "Failed to save configuration" };
  }
}

/**
 * Test WhatsApp API connection against Meta Graph API
 */
export async function testWhatsAppApiConnection(
  phoneNumberId: string,
  accessToken: string
): Promise<{ success: boolean; message: string; verifiedName?: string }> {
  try {
    if (!phoneNumberId || !accessToken) {
      return { success: false, message: "Phone Number ID and Meta Access Token are required." };
    }

    // Call Meta Graph API to verify phone number details
    const res = await fetch(`https://graph.facebook.com/v19.0/${phoneNumberId}?fields=verified_name,code_verification_status,display_phone_number,quality_rating`, {
      headers: {
        Authorization: `Bearer ${accessToken}`
      }
    });

    const data = await res.json();

    if (data.error) {
      return {
        success: false,
        message: data.error.message || "Meta API rejected credentials. Verify your token and Phone ID."
      };
    }

    const verifiedName = data.verified_name || data.display_phone_number || "Meta Verified WhatsApp Business Account";
    return {
      success: true,
      message: `Connection Verified! Linked to: ${verifiedName} (${data.display_phone_number || "Active"})`,
      verifiedName
    };
  } catch (err: any) {
    return {
      success: false,
      message: `Connection failed: ${err.message || "Could not reach Meta Graph API"}`
    };
  }
}

/**
 * Fetch all conversations grouped by Lead with their latest message
 */
export async function getWhatsAppConversationsAction(): Promise<any[]> {
  try {
    const user = await getCurrentUser();
    const orgId = user?.organizationId;
    const isAdmin = user?.role === "ADMIN" || user?.role === "ROOT";

    const where: any = {
      ...(orgId ? { organizationId: orgId } : {}),
      phone: { not: "" }
    };

    // Non-admin callers only see WhatsApp messages of leads assigned to them
    if (!isAdmin && user?.id) {
      where.assignedToId = user.id;
    }

    // Fetch leads with their phone numbers & recent WhatsApp messages
    const leads = await prisma.lead.findMany({
      where,
      include: {
        whatsAppLogs: {
          orderBy: { createdAt: "desc" },
          take: 50
        },
        fileAttachments: {
          orderBy: { createdAt: "desc" },
          take: 5
        }
      },
      orderBy: { createdAt: "desc" }
    });

    // Fetch latest inbound timestamp per lead in a single query so >50 logs never lose 24h status
    const leadIds = leads.map((l) => l.id);
    const inboundGroups = leadIds.length
      ? await prisma.whatsAppLog.groupBy({
          by: ["leadId"],
          where: { leadId: { in: leadIds }, direction: "INBOUND" },
          _max: { createdAt: true },
        })
      : [];
    const lastInboundMap = new Map<string, Date | null>(
      inboundGroups.map((g) => [g.leadId, g._max.createdAt || null])
    );

    const mapped = leads.map((l) => {
      const logs = l.whatsAppLogs || [];
      const lastLog = logs[0] || null;
      const unreadCount = logs.filter(
        (m) => m.direction === "INBOUND" && m.status !== "READ"
      ).length;

      const cf = (l.customFields as any) || {};
      const sv = cf.siteVisit || {};

      return {
        leadId: l.id,
        name: l.name,
        phone: l.phone,
        status: l.status,
        scoreSiteVisit: l.scoreSiteVisit,
        siteVisitOtp: sv.otp || null,
        siteVisitDate: sv.date || null,
        lastMessage: lastLog ? lastLog.message : "No messages yet",
        lastMessageTime: lastLog ? lastLog.createdAt : l.createdAt,
        lastMessageDirection: lastLog ? lastLog.direction : null,
        lastInboundAt: lastInboundMap.get(l.id)?.toISOString() || null,
        unreadCount,
        messageCount: logs.length,
        messages: logs.slice().reverse()
      };
    });

    // Order like normal WhatsApp:
    // 1. Leads with messages come first, sorted by the latest message time (newest on top).
    // 2. Leads without messages come after, sorted by their creation date.
    mapped.sort((a, b) => {
      const aHas = (a.messageCount || 0) > 0;
      const bHas = (b.messageCount || 0) > 0;

      if (aHas && !bHas) return -1;
      if (!aHas && bHas) return 1;

      const timeA = new Date(a.lastMessageTime || 0).getTime();
      const timeB = new Date(b.lastMessageTime || 0).getTime();
      return timeB - timeA;
    });

    return mapped;
  } catch (err) {
    console.error("Failed to get WhatsApp conversations:", err);
    return [];
  }
}

/**
 * Upload a media file directly to Meta WhatsApp Cloud API
 */
export async function uploadWhatsAppMediaAction(formData: FormData): Promise<{
  success: boolean;
  mediaId?: string;
  url?: string;
  filename?: string;
  error?: string;
}> {
  try {
    const file = formData.get("file") as File;
    if (!file) {
      return { success: false, error: "No file provided" };
    }

    const config = await getWhatsAppApiConfig();
    if (!config.isConnected || !config.phoneNumberId || !config.accessToken) {
      return { success: false, error: "WhatsApp Cloud API is not configured" };
    }

    const metaFormData = new FormData();
    metaFormData.append("file", file, file.name);
    metaFormData.append("messaging_product", "whatsapp");
    metaFormData.append("type", file.type || "application/octet-stream");

    const res = await fetch(`https://graph.facebook.com/v19.0/${config.phoneNumberId}/media`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${config.accessToken}`
      },
      body: metaFormData
    });

    const data = await res.json();
    if (data?.id) {
      return {
        success: true,
        mediaId: data.id,
        url: `/api/whatsapp/media/${data.id}`,
        filename: file.name
      };
    } else {
      console.error("Meta media upload error:", data);
      const isAuthErr = data?.error?.code === 190 || data?.error?.type === "OAuthException" || (data?.error?.message || "").includes("expired");
      return {
        success: false,
        error: isAuthErr
          ? "Meta Access Token has expired (Authentication Error). Please update it in 'Connect API'."
          : (data?.error?.message || "Failed to upload media to WhatsApp Cloud API")
      };
    }
  } catch (err: any) {
    console.error("Upload media action failed:", err);
    return { success: false, error: err.message || "Failed to process media upload" };
  }
}

/**
 * Send an outbound WhatsApp message or document
 */
export async function sendWhatsAppMessageAction(params: {
  leadId: string;
  phone: string;
  message: string;
  mediaUrl?: string;
  mediaId?: string;
  mediaType?: "document" | "image" | "audio";
  filename?: string;
}): Promise<{ success: boolean; log?: any; metaDelivered?: boolean; windowLocked?: boolean; error?: string }> {
  try {
    const { leadId, phone, message, mediaUrl, mediaId, mediaType, filename } = params;
    const cleanPhone = phone.replace(/[^0-9]/g, "");
    const formattedPhone = cleanPhone.length === 10 ? `91${cleanPhone}` : cleanPhone;

    // Enforce Meta 24-hour customer service window for free-form text & attachments
    const latestInbound = await prisma.whatsAppLog.findFirst({
      where: { leadId, direction: "INBOUND" },
      orderBy: { createdAt: "desc" },
      select: { createdAt: true },
    });
    const hasOpen24hWindow =
      latestInbound &&
      Date.now() - new Date(latestInbound.createdAt).getTime() < WHATSAPP_24H_WINDOW_MS;

    if (!hasOpen24hWindow) {
      return {
        success: false,
        windowLocked: true,
        error:
          "24-Hour Chat Window Locked (Meta Rule): Custom messages & attachments cannot be sent right now. How to start normal chat: (1) Send an approved Meta template, (2) Wait for the client to reply on WhatsApp, (3) Normal 24-hour chat unlocks automatically as soon as their reply arrives.",
      };
    }

    let finalMessage = message.trim();
    const effectiveUrl = mediaUrl || (mediaId ? `/api/whatsapp/media/${mediaId}` : "");

    if (effectiveUrl) {
      if (mediaType === "document") {
        finalMessage = `📄 Document: ${filename || "Document.pdf"} | ${effectiveUrl}${finalMessage ? `\n\n${finalMessage}` : ""}`;
      } else if (mediaType === "image") {
        finalMessage = `📷 Photo: ${filename || "Photo.jpg"} | ${effectiveUrl}${finalMessage ? `\n\n${finalMessage}` : ""}`;
      }
    }

    if (!finalMessage) {
      return { success: false, error: "Message content or document is required" };
    }

    // 1. Check if Meta Cloud API is configured to dispatch real message
    const config = await getWhatsAppApiConfig();
    let metaDelivered = false;
    let metaError: string | null = null;

    if (config.isConnected && config.phoneNumberId && config.accessToken) {
      try {
        let payload: any = {
          messaging_product: "whatsapp",
          recipient_type: "individual",
          to: formattedPhone,
        };

        if (mediaType === "document") {
          payload.type = "document";
          if (mediaId) {
            payload.document = {
              id: mediaId,
              caption: message.trim() || undefined,
              filename: filename || "Document.pdf"
            };
          } else if (mediaUrl) {
            payload.document = {
              link: mediaUrl.startsWith("http") ? mediaUrl : `${process.env.NEXTAUTH_URL || ""}${mediaUrl}`,
              caption: message.trim() || undefined,
              filename: filename || "Document.pdf"
            };
          }
        } else if (mediaType === "image") {
          payload.type = "image";
          if (mediaId) {
            payload.image = {
              id: mediaId,
              caption: message.trim() || undefined
            };
          } else if (mediaUrl) {
            payload.image = {
              link: mediaUrl.startsWith("http") ? mediaUrl : `${process.env.NEXTAUTH_URL || ""}${mediaUrl}`,
              caption: message.trim() || undefined
            };
          }
        } else {
          payload.type = "text";
          payload.text = { body: finalMessage };
        }

        const metaRes = await fetch(`https://graph.facebook.com/v19.0/${config.phoneNumberId}/messages`, {
          method: "POST",
          headers: {
            Authorization: `Bearer ${config.accessToken}`,
            "Content-Type": "application/json"
          },
          body: JSON.stringify(payload)
        });

        const metaData = await metaRes.json();
        if (metaData?.messages?.[0]?.id) {
          metaDelivered = true;
        } else if (metaData?.error) {
          console.warn("Meta Cloud API warning:", metaData.error.message);
          const isAuthErr = metaData.error.code === 190 || metaData.error.type === "OAuthException" || (metaData.error.message || "").includes("expired");
          metaError = isAuthErr
            ? "Meta Access Token has expired (Authentication Error). Please update it in 'Connect API'."
            : metaData.error.message;
        }
      } catch (metaErr: any) {
        console.error("Meta dispatch error:", metaErr);
        metaError = metaErr.message;
      }
    } else {
      metaError = "WhatsApp Cloud API is not configured or access token is missing.";
    }

    // 2. Persist in database
    const log = await prisma.whatsAppLog.create({
      data: {
        leadId,
        direction: "OUTBOUND",
        message: finalMessage,
        status: metaError ? "FAILED" : (metaDelivered ? "DELIVERED" : "SENT")
      }
    });

    // 3. If an attachment was sent, also save to lead's file attachments
    if (mediaUrl && filename) {
      const user = await getCurrentUser();
      if (user?.id) {
        await prisma.fileAttachment.create({
          data: {
            leadId,
            userId: user.id,
            name: filename,
            url: mediaUrl,
            type: mediaType || "document"
          }
        }).catch(() => {});
      }
    }

    if (metaError) {
      return { success: false, log, metaDelivered: false, error: metaError };
    }

    return { success: true, log, metaDelivered };
  } catch (err: any) {
    console.error("Failed to send WhatsApp message:", err);
    return { success: false, error: err.message || "Failed to send message" };
  }
}

/**
 * Simulate an inbound WhatsApp message or client document (for local testing)
 */
export async function simulateIncomingWhatsAppAction(params: {
  leadId: string;
  message: string;
  mediaUrl?: string;
  mediaType?: "document" | "image";
  filename?: string;
}): Promise<{ success: boolean; log?: any; error?: string }> {
  try {
    const { leadId, message, mediaUrl, mediaType, filename } = params;

    let finalMessage = message.trim();
    if (mediaUrl) {
      if (mediaType === "document") {
        finalMessage = `📄 Document: ${filename || "Client_FloorPlan.pdf"} | ${mediaUrl}${finalMessage ? `\n\n${finalMessage}` : ""}`;
      } else if (mediaType === "image") {
        finalMessage = `📷 Photo: ${filename || "Site_Reference.jpg"} | ${mediaUrl}${finalMessage ? `\n\n${finalMessage}` : ""}`;
      }
    }

    if (!finalMessage) {
      return { success: false, error: "Message or media content is required." };
    }

    const log = await prisma.whatsAppLog.create({
      data: {
        leadId,
        direction: "INBOUND",
        message: finalMessage,
        status: "DELIVERED"
      }
    });

    return { success: true, log };
  } catch (err: any) {
    return { success: false, error: err.message };
  }
}

/**
 * Clear all WhatsApp conversation messages for a specific lead
 */
export async function clearLeadWhatsAppChatAction(
  leadId: string
): Promise<{ success: boolean; count?: number; error?: string }> {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return { success: false, error: "Unauthorized" };
    }

    const res = await prisma.whatsAppLog.deleteMany({
      where: { leadId }
    });

    revalidatePath(`/leads/${leadId}`);
    revalidatePath("/whatsapp");

    return { success: true, count: res.count };
  } catch (err: any) {
    console.error("Failed to clear WhatsApp chat:", err);
    return { success: false, error: err.message || "Failed to clear chat." };
  }
}

/**
 * Clear all WhatsApp logs across all leads (admin reset)
 */
export async function clearAllWhatsAppLogsAction(): Promise<{ success: boolean; count?: number; error?: string }> {
  try {
    const user = await getCurrentUser();
    if (!user || (user.role !== "ADMIN" && user.role !== "ROOT")) {
      return { success: false, error: "Unauthorized. Admin permissions required." };
    }

    const res = await prisma.whatsAppLog.deleteMany({});
    revalidatePath("/whatsapp");
    revalidatePath("/leads");

    return { success: true, count: res.count };
  } catch (err: any) {
    console.error("Failed to clear all WhatsApp logs:", err);
    return { success: false, error: err.message || "Failed to clear all logs." };
  }
}

/**
 * Load status-to-template automation rules and synced Meta templates
 */
export async function getWhatsAppTemplateConfigAction(): Promise<WhatsAppTemplateAutomationConfig> {
  try {
    const user = await getCurrentUser();
    if (!user || !user.organizationId) {
      return DEFAULT_TEMPLATE_CONFIG;
    }

    const org = await prisma.organization.findUnique({
      where: { id: user.organizationId },
      select: { customFieldLabels: true },
    });

    return extractWhatsAppTemplateConfig(org?.customFieldLabels);
  } catch (err) {
    console.error("Failed to get WhatsApp template config:", err);
    return DEFAULT_TEMPLATE_CONFIG;
  }
}

/**
 * Sync approved WhatsApp Message Templates from Meta Business Manager via WABA ID
 */
export async function syncMetaWhatsAppTemplatesAction(
  overrideWabaId?: string,
  overrideAccessToken?: string
): Promise<{
  success: boolean;
  templates?: MetaSyncedTemplate[];
  approvedCount?: number;
  pendingCount?: number;
  totalCount?: number;
  resolvedWabaId?: string;
  needsWabaId?: boolean;
  error?: string;
}> {
  try {
    const user = await getCurrentUser();
    if (!user || !user.organizationId || (user.role !== "ADMIN" && user.role !== "ROOT")) {
      return { success: false, error: "Admin permissions required." };
    }

    const org = await prisma.organization.findUnique({
      where: { id: user.organizationId },
      select: { customFieldLabels: true },
    });

    const currentLabels = ((org?.customFieldLabels as any) || {}) as Record<string, any>;
    const waConfig = currentLabels.whatsAppApiConfig || DEFAULT_CONFIG;
    let wabaId = (overrideWabaId ?? waConfig.wabaId ?? "").trim();
    const accessToken = (overrideAccessToken ?? waConfig.accessToken ?? "").trim();
    const phoneNumberId = String(waConfig.phoneNumberId || "").trim();

    if (!accessToken) {
      return {
        success: false,
        error: "Permanent Access Token is required in WhatsApp Hub -> Connect API.",
      };
    }

    let discoveredWabaId = "";
    if (!wabaId) {
      // Attempt 1: debug_token granular_scopes often lists the authorized WABA ID directly
      try {
        const dbgRes = await fetch(
          `https://graph.facebook.com/v19.0/debug_token?input_token=${encodeURIComponent(accessToken)}&access_token=${encodeURIComponent(accessToken)}`,
          { cache: "no-store" }
        );
        const dbgData = await dbgRes.json();
        const scopes: any[] = Array.isArray(dbgData?.data?.granular_scopes)
          ? dbgData.data.granular_scopes
          : [];
        const waScope = scopes.find(
          (s) =>
            (s?.scope === "whatsapp_business_management" || s?.scope === "whatsapp_business_messaging") &&
            Array.isArray(s?.target_ids) &&
            s.target_ids.length > 0
        );
        if (waScope?.target_ids?.[0]) {
          discoveredWabaId = String(waScope.target_ids[0]).trim();
        }
      } catch {}

      // Attempt 2: query businesses owned WABAs if debug_token didn't include target_ids
      if (!discoveredWabaId) {
        try {
          const bizRes = await fetch(
            `https://graph.facebook.com/v19.0/me/businesses?fields=id,owned_whatsapp_business_accounts{id}&limit=10`,
            { headers: { Authorization: `Bearer ${accessToken}` }, cache: "no-store" }
          );
          const bizData = await bizRes.json();
          const businesses: any[] = Array.isArray(bizData?.data) ? bizData.data : [];
          for (const b of businesses) {
            const wabas: any[] = Array.isArray(b?.owned_whatsapp_business_accounts?.data)
              ? b.owned_whatsapp_business_accounts.data
              : [];
            if (wabas[0]?.id) {
              discoveredWabaId = String(wabas[0].id).trim();
              break;
            }
          }
        } catch {}
      }

      if (discoveredWabaId) {
        wabaId = discoveredWabaId;
      }
    }

    if (!wabaId) {
      return {
        success: false,
        needsWabaId: true,
        error: `Meta WABA ID (WhatsApp Business Account ID) is missing for Phone ID ${phoneNumberId || "(connected)"}. Paste your WABA ID below and click Sync.`,
      };
    }

    const res = await fetch(
      `https://graph.facebook.com/v19.0/${encodeURIComponent(wabaId)}/message_templates?limit=200`,
      {
        headers: {
          Authorization: `Bearer ${accessToken}`,
        },
        cache: "no-store",
      }
    );

    const data = await res.json();
    if (!res.ok || data?.error) {
      return {
        success: false,
        needsWabaId: !waConfig.wabaId,
        error: data?.error?.message || "Meta Graph API failed to fetch message templates.",
      };
    }

    const rawList: any[] = Array.isArray(data?.data) ? data.data : [];
    const mapped: MetaSyncedTemplate[] = rawList
      .map((t) => {
        const components: any[] = Array.isArray(t.components) ? t.components : [];
        const bodyComp = components.find((c) => String(c.type || "").toUpperCase() === "BODY");
        const headerComp = components.find((c) => String(c.type || "").toUpperCase() === "HEADER");
        const footerComp = components.find((c) => String(c.type || "").toUpperCase() === "FOOTER");
        const bodyText = String(bodyComp?.text || "");
        const headerFormat = String(headerComp?.format || (headerComp ? "TEXT" : "NONE")).toUpperCase();
        const headerType: MetaSyncedTemplate["headerType"] =
          headerFormat === "IMAGE" || headerFormat === "DOCUMENT" || headerFormat === "VIDEO" || headerFormat === "TEXT"
            ? headerFormat
            : "NONE";

        return {
          id: t.id ? String(t.id) : undefined,
          name: String(t.name || "").trim(),
          language: String(t.language || "en").trim(),
          category: t.category ? String(t.category) : undefined,
          status: t.status ? String(t.status).toUpperCase() : "APPROVED",
          bodyText,
          headerType,
          headerText: headerType === "TEXT" && headerComp?.text ? String(headerComp.text) : undefined,
          footerText: footerComp?.text ? String(footerComp.text) : undefined,
          variableTokens: extractTemplateVariables(bodyText),
          isCustomLocal: false,
        };
      })
      .filter((t) => Boolean(t.name))
      .sort((a, b) => {
        if (a.status === "APPROVED" && b.status !== "APPROVED") return -1;
        if (a.status !== "APPROVED" && b.status === "APPROVED") return 1;
        return a.name.localeCompare(b.name);
      });

    const prevConfig = extractWhatsAppTemplateConfig(currentLabels);
    const metaKeySet = new Set(mapped.map((m) => `${m.name.toLowerCase()}__${m.language.toLowerCase()}`));
    const preservedCustom = (prevConfig.syncedTemplates || []).filter(
      (t) => t.isCustomLocal && !metaKeySet.has(`${t.name.toLowerCase()}__${(t.language || "en").toLowerCase()}`)
    );

    const updatedTemplateConfig: WhatsAppTemplateAutomationConfig = {
      ...prevConfig,
      syncedTemplates: [...mapped, ...preservedCustom],
      lastSyncedAt: new Date().toISOString(),
    };

    // Persist discovered or manually entered WABA ID into whatsAppApiConfig too
    const nextWaConfig =
      wabaId && wabaId !== waConfig.wabaId
        ? { ...waConfig, wabaId }
        : waConfig;

    await prisma.organization.update({
      where: { id: user.organizationId },
      data: {
        customFieldLabels: {
          ...currentLabels,
          whatsAppApiConfig: nextWaConfig,
          [WHATSAPP_TEMPLATE_CONFIG_KEY]: updatedTemplateConfig as any,
        },
      },
    });

    revalidatePath("/whatsapp");
    revalidatePath("/whatsapp-templates");
    revalidatePath("/settings");

    const approvedCount = mapped.filter((m) => m.status === "APPROVED").length;
    const pendingCount = mapped.filter((m) => m.status === "PENDING").length;

    return {
      success: true,
      templates: updatedTemplateConfig.syncedTemplates,
      approvedCount,
      pendingCount,
      totalCount: rawList.length,
      resolvedWabaId: wabaId,
    };
  } catch (err: any) {
    console.error("Failed to sync Meta templates:", err);
    return { success: false, error: err.message || "Failed to sync Meta templates." };
  }
}

/**
 * Save automated status-to-template mapping rules
 */
export async function saveWhatsAppTemplateRulesAction(
  rules: StatusTemplateRule[]
): Promise<{ success: boolean; config?: WhatsAppTemplateAutomationConfig; error?: string }> {
  try {
    const user = await getCurrentUser();
    if (!user || !user.organizationId || (user.role !== "ADMIN" && user.role !== "ROOT")) {
      return { success: false, error: "Admin permissions required." };
    }

    const org = await prisma.organization.findUnique({
      where: { id: user.organizationId },
      select: { customFieldLabels: true },
    });

    const currentLabels = ((org?.customFieldLabels as any) || {}) as Record<string, any>;
    const prevConfig = extractWhatsAppTemplateConfig(currentLabels);

    const sanitizedRules: StatusTemplateRule[] = (Array.isArray(rules) ? rules : [])
      .map((r) => ({
        id: String(r.id || `rule_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`),
        statusKey: String(r.statusKey || "").trim(),
        enabled: Boolean(r.enabled),
        templateName: String(r.templateName || "").trim(),
        languageCode: String(r.languageCode || "en").trim() || "en",
        bodyText: typeof r.bodyText === "string" ? r.bodyText : undefined,
        headerType: r.headerType || "NONE",
        headerMediaUrl: r.headerMediaUrl ? String(r.headerMediaUrl).trim() : undefined,
        variableMappings: Array.isArray(r.variableMappings) ? r.variableMappings : [],
      }))
      .filter((r) => Boolean(r.statusKey) && Boolean(r.templateName));

    const updatedTemplateConfig: WhatsAppTemplateAutomationConfig = {
      ...prevConfig,
      rules: sanitizedRules,
    };

    await prisma.organization.update({
      where: { id: user.organizationId },
      data: {
        customFieldLabels: {
          ...currentLabels,
          [WHATSAPP_TEMPLATE_CONFIG_KEY]: updatedTemplateConfig as any,
        },
      },
    });

    revalidatePath("/whatsapp");
    revalidatePath("/whatsapp-templates");
    revalidatePath("/settings");
    return { success: true, config: updatedTemplateConfig };
  } catch (err: any) {
    console.error("Failed to save WhatsApp template rules:", err);
    return { success: false, error: err.message || "Failed to save rules." };
  }
}

/**
 * Save manually created or edited WhatsApp templates inside the CRM library (Admin only)
 */
export async function saveCustomWhatsAppTemplatesAction(
  templates: MetaSyncedTemplate[]
): Promise<{ success: boolean; config?: WhatsAppTemplateAutomationConfig; error?: string }> {
  try {
    const user = await getCurrentUser();
    if (!user || !user.organizationId || (user.role !== "ADMIN" && user.role !== "ROOT")) {
      return { success: false, error: "Admin permissions required." };
    }

    const org = await prisma.organization.findUnique({
      where: { id: user.organizationId },
      select: { customFieldLabels: true },
    });

    const currentLabels = ((org?.customFieldLabels as any) || {}) as Record<string, any>;
    const prevConfig = extractWhatsAppTemplateConfig(currentLabels);

    const sanitizedTemplates: MetaSyncedTemplate[] = (Array.isArray(templates) ? templates : [])
      .map((t) => {
        const cleanBody = String(t.bodyText || "");
        const extracted = extractTemplateVariables(cleanBody);
        return {
          id: t.id ? String(t.id) : `local_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          name: String(t.name || "").trim(),
          language: String(t.language || "en").trim() || "en",
          category: t.category ? String(t.category).toUpperCase() : "UTILITY",
          status: t.status ? String(t.status).toUpperCase() : "MANUAL",
          bodyText: cleanBody,
          headerType: (t.headerType || "NONE") as MetaSyncedTemplate["headerType"],
          headerText: t.headerText ? String(t.headerText) : undefined,
          footerText: t.footerText ? String(t.footerText) : undefined,
          variableTokens:
            Array.isArray(t.variableTokens) && t.variableTokens.length > 0 && !cleanBody
              ? t.variableTokens
              : extracted,
          isCustomLocal: t.isCustomLocal !== undefined ? Boolean(t.isCustomLocal) : true,
        };
      })
      .filter((t) => Boolean(t.name));

    const updatedTemplateConfig: WhatsAppTemplateAutomationConfig = {
      ...prevConfig,
      syncedTemplates: sanitizedTemplates,
    };

    await prisma.organization.update({
      where: { id: user.organizationId },
      data: {
        customFieldLabels: {
          ...currentLabels,
          [WHATSAPP_TEMPLATE_CONFIG_KEY]: updatedTemplateConfig as any,
        },
      },
    });

    revalidatePath("/whatsapp");
    revalidatePath("/whatsapp-templates");
    revalidatePath("/settings");
    return { success: true, config: updatedTemplateConfig };
  } catch (err: any) {
    console.error("Failed to save custom WhatsApp templates:", err);
    return { success: false, error: err.message || "Failed to save templates." };
  }
}

/**
 * Create & submit a new template directly to Meta WhatsApp Business API (optional in-app push to Meta)
 */
export async function submitWhatsAppTemplateToMetaAction(input: {
  name: string;
  language: string;
  category: "UTILITY" | "MARKETING" | "AUTHENTICATION";
  headerType?: "NONE" | "TEXT" | "IMAGE" | "DOCUMENT" | "VIDEO";
  headerText?: string;
  bodyText: string;
  footerText?: string;
}): Promise<{ success: boolean; metaId?: string; status?: string; error?: string }> {
  try {
    const user = await getCurrentUser();
    if (!user || !user.organizationId || (user.role !== "ADMIN" && user.role !== "ROOT")) {
      return { success: false, error: "Admin permissions required." };
    }

    const org = await prisma.organization.findUnique({
      where: { id: user.organizationId },
      select: { customFieldLabels: true },
    });

    const currentLabels = ((org?.customFieldLabels as any) || {}) as Record<string, any>;
    const waConfig = currentLabels.whatsAppApiConfig || DEFAULT_CONFIG;
    const wabaId = String(waConfig.wabaId || "").trim();
    const accessToken = String(waConfig.accessToken || "").trim();

    if (!wabaId || !accessToken) {
      return {
        success: false,
        error: "WABA ID and Access Token are required in Connect API to submit templates to Meta.",
      };
    }

    const cleanName = String(input.name || "")
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9_]/g, "_");
    if (!cleanName || !input.bodyText?.trim()) {
      return { success: false, error: "Template name and body text are required." };
    }

    const components: any[] = [];
    if (input.headerType === "TEXT" && input.headerText?.trim()) {
      components.push({
        type: "HEADER",
        format: "TEXT",
        text: input.headerText.trim(),
      });
    } else if (input.headerType === "IMAGE" || input.headerType === "DOCUMENT" || input.headerType === "VIDEO") {
      components.push({
        type: "HEADER",
        format: input.headerType,
      });
    }

    const bodyTokens = extractTemplateVariables(input.bodyText);
    const bodyComp: any = {
      type: "BODY",
      text: input.bodyText.trim(),
    };
    if (bodyTokens.length > 0) {
      const sampleRow = bodyTokens.map((tok, i) => `Sample_${tok || i + 1}`);
      bodyComp.example = { body_text: [sampleRow] };
    }
    components.push(bodyComp);

    if (input.footerText?.trim()) {
      components.push({
        type: "FOOTER",
        text: input.footerText.trim(),
      });
    }

    const res = await fetch(
      `https://graph.facebook.com/v19.0/${encodeURIComponent(wabaId)}/message_templates`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          name: cleanName,
          language: (input.language || "en").trim(),
          category: input.category || "UTILITY",
          components,
        }),
      }
    );

    const data = await res.json();
    if (!res.ok || data?.error) {
      return {
        success: false,
        error: data?.error?.message || "Meta rejected template submission.",
      };
    }

    return {
      success: true,
      metaId: data?.id ? String(data.id) : undefined,
      status: data?.status ? String(data.status) : "PENDING",
    };
  } catch (err: any) {
    console.error("Failed to submit template to Meta:", err);
    return { success: false, error: err.message || "Failed to submit template to Meta." };
  }
}

/**
 * Send an approved Meta template message manually from WhatsApp Hub (works outside 24h window)
 */
export async function sendManualWhatsAppTemplateAction(params: {
  leadId: string;
  templateName: string;
  languageCode: string;
  bodyText?: string;
  headerType?: "NONE" | "TEXT" | "IMAGE" | "DOCUMENT" | "VIDEO";
  headerMediaUrl?: string;
  variableMappings?: TemplateVariableMapping[];
}): Promise<{ success: boolean; log?: any; metaDelivered?: boolean; error?: string }> {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return { success: false, error: "Unauthorized" };
    }

    const res = await dispatchMetaTemplateToLead({
      leadId: params.leadId,
      templateName: params.templateName,
      languageCode: params.languageCode,
      bodyText: params.bodyText,
      headerType: params.headerType,
      headerMediaUrl: params.headerMediaUrl,
      variableMappings: params.variableMappings,
    });

    revalidatePath("/whatsapp");
    revalidatePath(`/leads/${params.leadId}`);
    return res;
  } catch (err: any) {
    return { success: false, error: err.message || "Failed to send template." };
  }
}
