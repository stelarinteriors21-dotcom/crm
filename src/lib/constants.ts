export const LEAD_STATUS_COLORS: Record<string, string> = {
  "Fresh": "bg-teal-500 text-white",
  "FRESH": "bg-teal-500 text-white",
  "NEW": "bg-teal-500 text-white",
  "RNR": "bg-gray-400 text-white",
  "Contacted": "bg-indigo-500 text-white",
  "follow up": "bg-blue-500 text-white",
  "Follow Up": "bg-blue-500 text-white",
  "Junk": "bg-gray-600 text-white",
  "Lost": "bg-gray-600 text-white",
  "Job enquiry": "bg-gray-500 text-white",
  "just curious": "bg-gray-500 text-white",
  "Hold": "bg-gray-500 text-white",
  "Site visit Scheduled": "bg-teal-600 text-white",
  "Site visit Rescheduled": "bg-teal-700 text-white",
  "Site visit Schedules": "bg-teal-600 text-white", // legacy alias
  "Site visit Recheduled": "bg-teal-700 text-white", // legacy alias
  "Site visit done": "bg-teal-800 text-white",
  "Estimate without site visit": "bg-amber-600 text-white",
  "Quotation without site visit": "bg-amber-600 text-white",
  "Quotation shared": "bg-yellow-500 text-white",
  "Estimated Quotation": "bg-yellow-600 text-white",
  "Revised Quotation": "bg-yellow-700 text-white",
  "final Quotation": "bg-yellow-800 text-white",
  "Advance recieved": "bg-blue-800 text-white",
  "Pay Pending": "bg-orange-600 text-white",
  "Won": "bg-green-600 text-white"
};

export const CALL_STATUS_OPTIONS = [
  "Not Called",
  "Contacted",
  "RNR",
  "Follow Up"
] as const;

export const CALL_STATUS_COLORS: Record<string, string> = {
  "Not Called": "bg-slate-100 text-slate-600 border border-slate-200",
  "Contacted": "bg-indigo-100 text-indigo-700 border border-indigo-200",
  "RNR": "bg-rose-100 text-rose-700 border border-rose-200",
  "Follow Up": "bg-blue-100 text-blue-700 border border-blue-200",
  "follow up": "bg-blue-100 text-blue-700 border border-blue-200",
};

export const PIPELINE_STAGE_OPTIONS = [
  "Fresh",
  "RNR",
  "Contacted",
  "follow up",
  "Site visit Scheduled",
  "Site visit Rescheduled",
  "Site visit done",
  "Estimate without site visit",
  "Quotation without site visit",
  "Quotation shared",
  "Estimated Quotation",
  "Revised Quotation",
  "final Quotation",
  "Advance recieved",
  "Pay Pending",
  "Won",
  "Junk"
];

export const LEAD_STATUS_OPTIONS = [
  "Fresh",
  "RNR",
  "Contacted",
  "follow up",
  "Junk",
  "Site visit Scheduled",
  "Site visit Rescheduled",
  "Site visit done",
  "Estimate without site visit",
  "Quotation without site visit",
  "Quotation shared",
  "Estimated Quotation",
  "Revised Quotation",
  "final Quotation",
  "Advance recieved",
  "Pay Pending",
  "Won"
];

export const PIPELINE_STAGE_GROUPS = [
  {
    category: "Initial & Calling Stages",
    description: "Uncalled fresh leads or pre-visit calling stages",
    statuses: [
      "Fresh",
      "RNR",
      "Contacted",
      "follow up"
    ]
  },
  {
    category: "Site Visit Milestones",
    description: "Scheduled, rescheduled, or completed on-site assessments",
    statuses: [
      "Site visit Scheduled",
      "Site visit Rescheduled",
      "Site visit done"
    ]
  },
  {
    category: "Quotation & Estimate Milestones",
    description: "Estimates and quotations delivered or in revision",
    statuses: [
      "Estimate without site visit",
      "Quotation without site visit",
      "Quotation shared",
      "Estimated Quotation",
      "Revised Quotation",
      "final Quotation"
    ]
  },
  {
    category: "Conversion & Deal Milestones",
    description: "Deals won, advance received, or payments pending",
    statuses: [
      "Advance recieved",
      "Pay Pending",
      "Won"
    ]
  },
  {
    category: "Closed / Disqualified",
    description: "Junk, lost, hold, or non-prospect inquiries",
    statuses: [
      "Junk",
      "Lost",
      "Job enquiry",
      "just curious",
      "Hold"
    ]
  }
];

// Whitelist for previous / past status milestone stages (excludes preliminary/trivial states like Fresh, RNR, Contacted, follow up, Junk)
export const PAST_MILESTONE_STATUS_OPTIONS: string[] = [
  "Site visit Scheduled",
  "Site visit Rescheduled",
  "Site visit Schedules", // legacy compatibility
  "Site visit Recheduled", // legacy compatibility
  "Site visit done",
  "Estimate without site visit",
  "Quotation without site visit",
  "Quotation shared",
  "Estimated Quotation",
  "Revised Quotation",
  "final Quotation",
  "Advance recieved",
  "Pay Pending",
  "Won",
];

export const PAST_MILESTONE_GROUPS = [
  {
    category: "Site Visit Milestones",
    description: "Scheduled, completed, or rescheduled on-site assessments",
    statuses: [
      "Site visit Scheduled",
      "Site visit Rescheduled",
      "Site visit done"
    ]
  },
  {
    category: "Quotation & Estimate Milestones",
    description: "Estimates and quotations delivered or in revision",
    statuses: [
      "Estimate without site visit",
      "Quotation without site visit",
      "Quotation shared",
      "Estimated Quotation",
      "Revised Quotation",
      "final Quotation"
    ]
  },
  {
    category: "Conversion & Deal Milestones",
    description: "Deals won, advance received, or payments pending",
    statuses: [
      "Advance recieved",
      "Pay Pending",
      "Won"
    ]
  }
];

export const NON_MILESTONE_STATUSES = new Set([
  "Fresh",
  "RNR",
  "Contacted",
  "follow up",
  "Junk",
  "Lost",
  "Job enquiry",
  "just curious",
  "Hold"
]);

export function normalizeMilestoneName(status?: string | null): string | null {
  if (!status) return null;
  if (status === "Site visit Schedules") return "Site visit Scheduled";
  if (status === "Site visit Recheduled") return "Site visit Rescheduled";
  if (status === "Quotation Requested") return null;
  return status;
}

export function isPastMilestoneStatus(status?: string | null): boolean {
  if (!status) return false;
  if (status === "Quotation Requested") return false;
  const normalized = normalizeMilestoneName(status);
  return PAST_MILESTONE_STATUS_OPTIONS.includes(normalized || status);
}

/**
 * Returns the most recent qualifying milestone status from customFields history.
 * Explicitly ignores non-milestone statuses (Fresh, RNR, Contacted, follow up, Junk, Quotation Requested).
 */
export function getLeadPastMilestone(customFields: any, currentStatus?: string | null): string | null {
  if (!customFields) return null;
  const normCurrent = normalizeMilestoneName(currentStatus) || currentStatus;

  // 1. Traverse statusHistory backwards to find the latest previous status that is a milestone
  if (Array.isArray(customFields.statusHistory) && customFields.statusHistory.length > 0) {
    for (let i = customFields.statusHistory.length - 1; i >= 0; i--) {
      const entry = customFields.statusHistory[i];
      const fromStatus = entry?.from;
      if (fromStatus && isPastMilestoneStatus(fromStatus)) {
        const normFrom = normalizeMilestoneName(fromStatus);
        if (normFrom && normFrom !== normCurrent) {
          return normFrom;
        }
      }
    }
  }

  // 2. Fall back to customFields.pastStatus if it qualifies as a milestone and isn't current status
  if (customFields.pastStatus && isPastMilestoneStatus(customFields.pastStatus)) {
    const normPast = normalizeMilestoneName(customFields.pastStatus);
    if (normPast && normPast !== normCurrent) {
      return normPast;
    }
  }

  return null;
}

/**
 * Computes both the latest past milestone and the complete set of historical milestones
 * reached by a lead (excluding preliminary non-milestones like Fresh, RNR, Contacted, follow up, Junk).
 */
export function computeLeadMilestones(statusHistory: any[], pastStatus?: string | null, currentStatus?: string | null) {
  const milestoneSet = new Set<string>();
  let latestMilestone: string | null = null;
  const normCurrent = normalizeMilestoneName(currentStatus) || currentStatus;

  if (Array.isArray(statusHistory)) {
    for (const item of statusHistory) {
      if (item?.from && isPastMilestoneStatus(item.from)) {
        const norm = normalizeMilestoneName(item.from);
        if (norm && norm !== normCurrent) {
          milestoneSet.add(norm);
        }
      }
    }
    for (let i = statusHistory.length - 1; i >= 0; i--) {
      const from = statusHistory[i]?.from;
      if (from && isPastMilestoneStatus(from)) {
        const norm = normalizeMilestoneName(from);
        if (norm && norm !== normCurrent) {
          latestMilestone = norm;
          break;
        }
      }
    }
  }

  if (!latestMilestone && pastStatus && isPastMilestoneStatus(pastStatus)) {
    const normPast = normalizeMilestoneName(pastStatus);
    if (normPast && normPast !== normCurrent) {
      latestMilestone = normPast;
      milestoneSet.add(normPast);
    }
  }

  return {
    pastStatus: latestMilestone,
    pastMilestones: Array.from(milestoneSet)
  };
}

const CALL_ONLY_STATUS_SET = new Set([
  "new",
  "fresh",
  "pending",
  "call not connected",
]);

/**
 * Normalizes a lead's Call Status into one of:
 * "Not Called" | "Contacted" | "RNR" | "Follow Up"
 */
export function getEffectiveCallStatus(lead: { callStatus?: string | null; status?: string | null; customFields?: any }): string {
  const cs = (lead.callStatus || "").trim();
  const csLow = cs.toLowerCase();
  if (csLow === "rnr") return "RNR";
  if (csLow === "contacted") return "Contacted";
  if (csLow === "follow up" || csLow === "followup" || csLow === "follow-up") return "Follow Up";
  if (csLow === "not called" && !lead.status) return "Not Called";

  // Legacy fallback if callStatus hasn't been populated yet
  const lsLow = (lead.status || "").trim().toLowerCase();
  if (lsLow === "rnr") return "RNR";
  if (lsLow === "contacted") return "Contacted";
  if (lsLow === "follow up" || lsLow === "followup" || lsLow === "follow-up") return "Follow Up";
  if (lead.customFields?.followUpDate) return "Follow Up";

  return cs || "Not Called";
}

/**
 * Derives the true Pipeline Stage from lead.status and structured customFields
 * (safely recovering milestones even if a legacy call action had previously overwritten status to RNR/Contacted).
 */
export function getEffectivePipelineStage(lead: { status?: string | null; callStatus?: string | null; customFields?: any }): string {
  const raw = (lead.status || "").trim();
  const norm = normalizeMilestoneName(raw) || raw;
  const low = norm.toLowerCase();

  // Already a real deal/work milestone or closed stage
  if (norm && !CALL_ONLY_STATUS_SET.has(low)) {
    return norm;
  }

  const cf = lead.customFields || {};

  // Check structured workflow objects in priority order
  const convStatus = typeof cf.converted === "object" ? cf.converted?.status : cf.converted;
  if (convStatus && ["Won", "Advance recieved", "Pay Pending"].includes(convStatus)) {
    return convStatus;
  }

  const junkStatus = typeof cf.junk === "object" ? cf.junk?.status : cf.junk;
  if (junkStatus && ["Junk", "Lost", "Job enquiry", "just curious", "Hold"].includes(junkStatus)) {
    return junkStatus;
  }

  const quoteObj = typeof cf.quotation === "object" ? cf.quotation : null;
  if (quoteObj) {
    const qStage = quoteObj.stage || quoteObj.status;
    const qSub = quoteObj.subStage;
    const isWithoutVisit = !!quoteObj.withoutSiteVisit ||
      qSub === "Estimate without site visit" ||
      qSub === "Quotation without site visit" ||
      qStage === "Estimate without site visit" ||
      qStage === "Quotation without site visit";
    if (qStage === "Final") return "final Quotation";
    if (qStage === "Revised") return "Revised Quotation";
    if (qStage === "Estimate" || qStage === "Quotation Requested") {
      if (isWithoutVisit) return "Estimate without site visit";
      if (qSub === "Sent") return "Quotation shared";
      return "Estimated Quotation";
    }
  }

  const svType = typeof cf.siteVisit === "object" ? cf.siteVisit?.type : cf.siteVisit;
  if (svType === "Done") return "Site visit done";
  if (svType === "Rescheduled") return "Site visit Rescheduled";
  if (svType === "Scheduled") return "Site visit Scheduled";

  const pastMilestone = getLeadPastMilestone(cf, norm);
  if (pastMilestone) return pastMilestone;

  const csLow = (lead.callStatus || "").trim().toLowerCase();
  if (csLow === "contacted") return "Contacted";
  if (csLow === "rnr") return "RNR";
  if (csLow === "follow up" || csLow === "followup" || csLow === "follow-up") return "follow up";

  return "Fresh";
}

