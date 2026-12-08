import prisma from "@/lib/prisma";

export const WHATSAPP_TEMPLATE_CONFIG_KEY = "whatsAppTemplateConfig";

export type TemplateVarSource =
  | "lead_name"
  | "lead_phone"
  | "lead_city"
  | "lead_budget"
  | "assignee_name"
  | "site_visit_date"
  | "site_visit_time"
  | "site_visit_otp"
  | "quotation_stage"
  | "company_name"
  | "static";

export interface TemplateVariableMapping {
  token: string; // e.g. "1", "2", or "customer_name"
  source: TemplateVarSource;
  staticValue?: string;
}

export interface MetaSyncedTemplate {
  id?: string;
  name: string;
  language: string;
  category?: string;
  status?: string;
  bodyText: string;
  headerType?: "NONE" | "TEXT" | "IMAGE" | "DOCUMENT" | "VIDEO";
  headerText?: string;
  footerText?: string;
  variableTokens: string[];
  isCustomLocal?: boolean;
}

export interface StatusTemplateRule {
  id: string;
  statusKey: string;
  enabled: boolean;
  templateName: string;
  languageCode: string;
  bodyText?: string;
  headerType?: "NONE" | "TEXT" | "IMAGE" | "DOCUMENT" | "VIDEO";
  headerMediaUrl?: string;
  variableMappings: TemplateVariableMapping[];
}

export interface WhatsAppTemplateAutomationConfig {
  rules: StatusTemplateRule[];
  syncedTemplates: MetaSyncedTemplate[];
  lastSyncedAt?: string;
}

export const DEFAULT_TEMPLATE_CONFIG: WhatsAppTemplateAutomationConfig = {
  rules: [],
  syncedTemplates: [],
};

export const TEMPLATE_TRIGGER_STATUS_OPTIONS: Array<{ group: string; values: string[] }> = [
  {
    group: "New & Calling Statuses",
    values: ["Fresh", "Contacted", "RNR", "Follow Up"],
  },
  {
    group: "Site Visit Milestones",
    values: ["Site visit Scheduled", "Site visit Rescheduled", "Site visit done"],
  },
  {
    group: "Quotation & Estimate Milestones",
    values: [
      "Estimate without site visit",
      "Quotation shared",
      "Estimated Quotation",
      "Revised Quotation",
      "final Quotation",
    ],
  },
  {
    group: "Conversion & Closure Milestones",
    values: [
      "Advance recieved",
      "Pay Pending",
      "Won",
      "Hold",
      "Junk",
      "Lost",
      "Job enquiry",
      "just curious",
    ],
  },
];

export const TEMPLATE_VARIABLE_SOURCE_OPTIONS: Array<{ value: TemplateVarSource; label: string }> = [
  { value: "lead_name", label: "Lead Name" },
  { value: "lead_phone", label: "Lead Phone" },
  { value: "lead_city", label: "City" },
  { value: "lead_budget", label: "Approximate Budget" },
  { value: "assignee_name", label: "Assigned Caller Name" },
  { value: "site_visit_date", label: "Site Visit Date" },
  { value: "site_visit_time", label: "Site Visit Time" },
  { value: "site_visit_otp", label: "Site Visit OTP" },
  { value: "quotation_stage", label: "Quotation Stage" },
  { value: "company_name", label: "Company / Org Name" },
  { value: "static", label: "Custom Fixed Text" },
];

export function normalizeTriggerStatus(raw?: string | null): string {
  const s = String(raw || "").trim().toLowerCase();
  if (!s) return "";
  if (s === "new" || s === "fresh" || s === "pending") return "fresh";
  if (s === "followup" || s === "follow up" || s === "follow-up") return "follow up";
  if (s === "site visit schedules" || s === "site visit scheduled") return "site visit scheduled";
  if (s === "site visit recheduled" || s === "site visit rescheduled") return "site visit rescheduled";
  if (s === "site visit done") return "site visit done";
  if (s === "quotation without site visit" || s === "estimate without site visit") {
    return "estimate without site visit";
  }
  return s;
}

export function extractTemplateVariables(text: string): string[] {
  if (!text) return [];
  const matches = Array.from(text.matchAll(/\{\{([a-zA-Z0-9_]+)\}\}/g));
  const seen = new Set<string>();
  const ordered: string[] = [];
  for (const m of matches) {
    const token = String(m[1] || "").trim();
    if (token && !seen.has(token)) {
      seen.add(token);
      ordered.push(token);
    }
  }
  return ordered;
}

export function extractWhatsAppTemplateConfig(
  customFieldLabels: unknown
): WhatsAppTemplateAutomationConfig {
  if (!customFieldLabels || typeof customFieldLabels !== "object" || Array.isArray(customFieldLabels)) {
    return { ...DEFAULT_TEMPLATE_CONFIG };
  }
  const raw = (customFieldLabels as Record<string, any>)[WHATSAPP_TEMPLATE_CONFIG_KEY];
  if (!raw || typeof raw !== "object") {
    return { ...DEFAULT_TEMPLATE_CONFIG };
  }

  return {
    rules: Array.isArray(raw.rules) ? raw.rules : [],
    syncedTemplates: Array.isArray(raw.syncedTemplates) ? raw.syncedTemplates : [],
    lastSyncedAt: typeof raw.lastSyncedAt === "string" ? raw.lastSyncedAt : undefined,
  };
}

export function resolveTemplateVariableValue(
  source: TemplateVarSource,
  staticValue: string | undefined,
  ctx: {
    lead: any;
    orgName: string;
  }
): string {
  const lead = ctx.lead || {};
  const cf = (lead.customFields && typeof lead.customFields === "object" ? lead.customFields : {}) as Record<string, any>;
  const sv = (cf.siteVisit && typeof cf.siteVisit === "object" ? cf.siteVisit : {}) as Record<string, any>;
  const q = (cf.quotation && typeof cf.quotation === "object" ? cf.quotation : {}) as Record<string, any>;

  switch (source) {
    case "lead_name":
      return String(lead.name || "Customer").trim();
    case "lead_phone":
      return String(lead.phone || "").trim() || "-";
    case "lead_city":
      return String(lead.city || "").trim() || "-";
    case "lead_budget":
      return String(lead.budget || cf.approximateBudget || "").trim() || "-";
    case "assignee_name":
      return String(lead.assignedTo?.name || "Stelar Team").trim();
    case "site_visit_date":
      return String(sv.date || cf.siteVisitDate || "").trim() || "TBD";
    case "site_visit_time":
      return String(sv.time || "").trim() || "TBD";
    case "site_visit_otp":
      return String(sv.otp || "").trim() || "-";
    case "quotation_stage":
      return String(q.stage || q.status || lead.status || "").trim() || "Quotation";
    case "company_name":
      return String(ctx.orgName || "Stelar Interiors").trim();
    case "static":
      return String(staticValue || "").trim() || "-";
    default:
      return String(staticValue || "").trim() || "-";
  }
}

export function renderTemplatePreviewText(
  bodyText: string | undefined,
  mappings: TemplateVariableMapping[],
  resolvedValues: Record<string, string>
): string {
  let text = (bodyText || "").trim();
  if (!text) {
    const vals = mappings.map((m) => resolvedValues[m.token]).filter(Boolean);
    return vals.length > 0 ? vals.join(" | ") : "Template notification";
  }
  for (const m of mappings) {
    const val = resolvedValues[m.token] || "";
    text = text.replace(new RegExp(`\\{\\{${m.token}\\}\\}`, "g"), val);
  }
  return text;
}

/**
 * Core non-throwing dispatcher that sends a Meta WhatsApp Template message for a lead.
 * Works both from automated status hooks and manual template sends in WhatsApp Hub.
 */
export async function dispatchMetaTemplateToLead(params: {
  leadId: string;
  templateName: string;
  languageCode: string;
  bodyText?: string;
  headerType?: "NONE" | "TEXT" | "IMAGE" | "DOCUMENT" | "VIDEO";
  headerMediaUrl?: string;
  variableMappings?: TemplateVariableMapping[];
  triggerStatusLabel?: string;
}): Promise<{ success: boolean; log?: any; metaDelivered?: boolean; error?: string }> {
  try {
    const lead = await prisma.lead.findUnique({
      where: { id: params.leadId },
      include: {
        assignedTo: { select: { name: true } },
        organization: { select: { name: true, customFieldLabels: true } },
      },
    });

    if (!lead || !lead.phone) {
      return { success: false, error: "Lead or phone number not found." };
    }

    const cleanPhone = String(lead.phone).replace(/[^0-9]/g, "");
    if (cleanPhone.length < 10) {
      return { success: false, error: "Invalid lead phone number." };
    }
    const formattedPhone = cleanPhone.length === 10 ? `91${cleanPhone}` : cleanPhone;

    const orgLabels = (lead.organization?.customFieldLabels as Record<string, any>) || {};
    const waConfig = orgLabels.whatsAppApiConfig;

    if (!waConfig?.isConnected || !waConfig?.phoneNumberId || !waConfig?.accessToken) {
      return { success: false, error: "WhatsApp Cloud API is not configured." };
    }

    const mappings = Array.isArray(params.variableMappings) ? params.variableMappings : [];
    const resolvedByToken: Record<string, string> = {};
    for (const m of mappings) {
      resolvedByToken[m.token] = resolveTemplateVariableValue(m.source, m.staticValue, {
        lead,
        orgName: lead.organization?.name || "Stelar Interiors",
      });
    }

    const components: any[] = [];

    if (params.headerMediaUrl && (params.headerType === "IMAGE" || params.headerType === "DOCUMENT" || params.headerType === "VIDEO")) {
      const mediaTypeLower = params.headerType.toLowerCase();
      components.push({
        type: "header",
        parameters: [
          {
            type: mediaTypeLower,
            [mediaTypeLower]: { link: params.headerMediaUrl },
          },
        ],
      });
    }

    if (mappings.length > 0) {
      components.push({
        type: "body",
        parameters: mappings.map((m) => {
          const val = resolvedByToken[m.token] || "-";
          const isNumericToken = /^\d+$/.test(m.token);
          return isNumericToken
            ? { type: "text", text: val }
            : { type: "text", parameter_name: m.token, text: val };
        }),
      });
    }

    const payload: any = {
      messaging_product: "whatsapp",
      recipient_type: "individual",
      to: formattedPhone,
      type: "template",
      template: {
        name: params.templateName.trim(),
        language: { code: (params.languageCode || "en").trim() },
        ...(components.length > 0 ? { components } : {}),
      },
    };

    let metaDelivered = false;
    let metaError: string | null = null;

    try {
      const metaRes = await fetch(
        `https://graph.facebook.com/v19.0/${waConfig.phoneNumberId}/messages`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${waConfig.accessToken}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify(payload),
        }
      );

      const metaData = await metaRes.json();
      if (metaData?.messages?.[0]?.id) {
        metaDelivered = true;
      } else if (metaData?.error) {
        console.warn("[WhatsApp Auto-Template] Meta warning:", metaData.error.message);
        metaError = metaData.error.message || "Failed to dispatch template";
      }
    } catch (fetchErr: any) {
      console.error("[WhatsApp Auto-Template] Fetch error:", fetchErr);
      metaError = fetchErr.message || "Network error contacting Meta Graph API";
    }

    const renderedBody = renderTemplatePreviewText(params.bodyText, mappings, resolvedByToken);
    const triggerTag = params.triggerStatusLabel ? ` (${params.triggerStatusLabel})` : "";
    const logMessage = `📋 [Template: ${params.templateName}${triggerTag}]\n${renderedBody}`;

    const log = await prisma.whatsAppLog.create({
      data: {
        leadId: lead.id,
        direction: "OUTBOUND",
        message: logMessage,
        status: metaError ? "FAILED" : metaDelivered ? "DELIVERED" : "SENT",
      },
    });

    if (metaError) {
      return { success: false, log, metaDelivered: false, error: metaError };
    }

    return { success: true, log, metaDelivered };
  } catch (err: any) {
    console.error("[WhatsApp Auto-Template] Dispatch exception:", err);
    return { success: false, error: err.message || "Unknown template dispatch error" };
  }
}

/**
 * Evaluates status transition events for a lead and sends matching Meta template(s)
 * automatically. Safe and non-throwing: never blocks CRM lead/call saves.
 */
export async function triggerWhatsAppTemplateForLeadStatus(params: {
  leadId: string;
  organizationId?: string | null;
  status?: string | null;
  previousStatus?: string | null;
  callStatus?: string | null;
  previousCallStatus?: string | null;
  isRescheduledOverride?: boolean;
}): Promise<void> {
  try {
    const candidateStatuses: Array<{ raw: string; norm: string }> = [];

    if (params.status) {
      const nextNorm = normalizeTriggerStatus(params.status);
      const prevNorm = normalizeTriggerStatus(params.previousStatus);
      const shouldFireStage =
        params.previousStatus === undefined ||
        params.previousStatus === null ||
        nextNorm !== prevNorm ||
        Boolean(params.isRescheduledOverride && nextNorm === "site visit rescheduled");

      if (shouldFireStage && nextNorm) {
        candidateStatuses.push({ raw: params.status, norm: nextNorm });
      }
    }

    if (params.callStatus) {
      const nextCallNorm = normalizeTriggerStatus(params.callStatus);
      const prevCallNorm = normalizeTriggerStatus(params.previousCallStatus);
      const shouldFireCall =
        params.previousCallStatus === undefined ||
        params.previousCallStatus === null ||
        nextCallNorm !== prevCallNorm;

      if (
        shouldFireCall &&
        nextCallNorm &&
        !candidateStatuses.some((c) => c.norm === nextCallNorm)
      ) {
        candidateStatuses.push({ raw: params.callStatus, norm: nextCallNorm });
      }
    }

    if (candidateStatuses.length === 0) return;

    let orgId = params.organizationId;
    if (!orgId) {
      const leadOrg = await prisma.lead.findUnique({
        where: { id: params.leadId },
        select: { organizationId: true },
      });
      orgId = leadOrg?.organizationId;
    }
    if (!orgId) return;

    const org = await prisma.organization.findUnique({
      where: { id: orgId },
      select: { customFieldLabels: true },
    });

    const tmplConfig = extractWhatsAppTemplateConfig(org?.customFieldLabels);
    const activeRules = tmplConfig.rules.filter((r) => r.enabled && r.templateName?.trim());
    if (activeRules.length === 0) return;

    const matchedRules = new Map<string, StatusTemplateRule>();
    for (const candidate of candidateStatuses) {
      for (const rule of activeRules) {
        if (normalizeTriggerStatus(rule.statusKey) === candidate.norm) {
          matchedRules.set(rule.templateName.trim(), rule);
        }
      }
    }

    if (matchedRules.size === 0) return;

    // Deduplicate against recent sends within the last 30 seconds for the same template
    const thirtySecondsAgo = new Date(Date.now() - 30 * 1000);
    const recentLogs = await prisma.whatsAppLog.findMany({
      where: {
        leadId: params.leadId,
        direction: "OUTBOUND",
        createdAt: { gte: thirtySecondsAgo },
      },
      select: { message: true },
    });

    for (const [, rule] of Array.from(matchedRules.entries())) {
      const marker = `[Template: ${rule.templateName.trim()}`;
      const recentlySent = recentLogs.some((l) => (l.message || "").includes(marker));
      if (recentlySent) continue;

      await dispatchMetaTemplateToLead({
        leadId: params.leadId,
        templateName: rule.templateName,
        languageCode: rule.languageCode || "en",
        bodyText: rule.bodyText,
        headerType: rule.headerType,
        headerMediaUrl: rule.headerMediaUrl,
        variableMappings: rule.variableMappings,
        triggerStatusLabel: rule.statusKey,
      });
    }
  } catch (err) {
    console.warn("[WhatsApp Auto-Template] Status hook skipped safely:", err);
  }
}
