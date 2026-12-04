"use client";

import React, { useState } from "react";
import { LEAD_STATUS_COLORS, CALL_STATUS_COLORS, getEffectivePipelineStage, getEffectiveCallStatus } from "@/lib/constants";
import { History, ArrowRight, X, Clock, User, PhoneCall } from "lucide-react";
import { formatDeterministicDateTime } from "@/lib/dateUtils";

const DISPLAY_NAMES: Record<string, string> = {
  "Advance recieved": "Advance Received",
  "final Quotation": "Final Quotation",
  "Site visit Scheduled": "Site Visit Scheduled",
  "Site visit Rescheduled": "Site Visit Rescheduled",
  "Site visit Schedules": "Site Visit Scheduled",
  "Site visit Recheduled": "Site Visit Rescheduled",
  "Site visit done": "Site Visit Done",
  "Estimate without site visit": "Estimate Without Site Visit",
  "Quotation without site visit": "Estimate Without Site Visit",
  "follow up": "Follow Up",
};

interface StatusHistoryItem {
  from: string;
  to: string;
  changedAt: string;
  changedBy?: string;
}

export default function LeadStatusDropdown({ 
  leadId, 
  initialStatus,
  callStatus: initialCallStatus,
  pastStatus: initialPastStatus,
  statusHistory: initialHistory = [],
  statusChangedAt,
  isAdmin = false 
}: { 
  leadId: string; 
  initialStatus: string;
  callStatus?: string | null;
  pastStatus?: string | null;
  statusHistory?: StatusHistoryItem[];
  statusChangedAt?: string | null;
  isAdmin?: boolean; 
}) {
  const effectiveStage = getEffectivePipelineStage({ status: initialStatus, callStatus: initialCallStatus, customFields: { statusHistory: initialHistory, pastStatus: initialPastStatus } });
  const effectiveCall = getEffectiveCallStatus({ callStatus: initialCallStatus, status: initialStatus });
  const history = initialHistory;
  const [showHistoryModal, setShowHistoryModal] = useState<boolean>(false);

  // Clean Pipeline Stage name & colors
  const stageClean = effectiveStage.replace(/\s*\([^)]*\)\s*/g, '').trim() || "Fresh";
  const stageClass = LEAD_STATUS_COLORS[stageClean] ?? LEAD_STATUS_COLORS[effectiveStage] ?? "bg-[#EFECE6] text-[#241A13] border border-[#DDD7CD]";
  const stageDisplayName = DISPLAY_NAMES[stageClean] || stageClean;
  const stageDotClass =
    stageClean === "Fresh" || stageClean === "FRESH" || stageClean === "NEW"
      ? "bg-[#E8891E]"
      : stageClean === "Won"
      ? "bg-white"
      : stageClean === "RNR"
      ? "bg-[#B3261E]"
      : stageClean === "Site visit done"
      ? "bg-[#1F7A45]"
      : "bg-[#E8891E]";

  // Call Status colors
  const callClass = CALL_STATUS_COLORS[effectiveCall] ?? "bg-[#EFECE6] text-[#5E5249] border border-[#DDD7CD]";

  return (
    <div className="mt-1.5 mb-2 flex items-center flex-wrap gap-2 relative">
      {/* 1. PIPELINE STAGE BADGE (Automated Milestone) */}
      <span
        title={`Pipeline Stage: ${stageDisplayName}`}
        className={`inline-flex items-center px-2.5 py-1 rounded-chip text-[13.5px] font-semibold tracking-wide ${stageClass}`}
      >
        <span className={`w-1.5 h-1.5 rounded-full mr-1.5 ${stageDotClass}`} />
        <span>Stage: {stageDisplayName}</span>
      </span>

      {/* 2. CALL STATUS BADGE (Reachability) */}
      <span
        title={`Call Status: ${effectiveCall}`}
        className={`inline-flex items-center text-[13.5px] px-2.5 py-1 rounded-chip font-semibold ${callClass}`}
      >
        <PhoneCall className="w-3 h-3 mr-1.5 opacity-80" />
        <span>Call: {effectiveCall}</span>
      </span>

      {/* 3. STATUS HISTORY TRIGGER */}
      {(history.length > 0 || statusChangedAt) && (
        <button
          type="button"
          onClick={() => setShowHistoryModal(true)}
          className="inline-flex items-center text-[12.5px] font-semibold text-[var(--st-walnut)] hover:text-[var(--st-ink)] bg-[var(--st-stone)] hover:bg-[#e5dfd6] border border-[var(--st-line)] px-2.5 py-1 rounded-chip transition-colors"
          title="View full status transition history"
        >
          <Clock className="w-3 h-3 mr-1" />
          <span>History {history.length > 0 ? `(${history.length})` : ""}</span>
        </button>
      )}

      {/* 4. STATUS HISTORY MODAL */}
      {showHistoryModal && (
        <div className="fixed inset-0 bg-[#241A13]/45 backdrop-blur-xs flex items-center justify-center z-[99999] p-4">
          <div className="st-dialog max-w-md w-full overflow-hidden flex flex-col">
            <div className="px-5 py-4 border-b border-[var(--st-line)] flex items-center justify-between bg-[var(--st-field)]">
              <div className="flex items-center space-x-2.5">
                <div className="w-8 h-8 rounded-smctl bg-[var(--st-stone)] text-[var(--st-walnut)] border border-[var(--st-line)] flex items-center justify-center">
                  <History className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-[16px] font-bold text-[var(--st-ink)] leading-none">Status audit trail</h3>
                  <p className="text-[13.5px] text-[var(--st-ink-2)] mt-1">Timeline of past and current statuses</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowHistoryModal(false)}
                className="p-1.5 text-[var(--st-ink-2)] hover:text-[var(--st-walnut)] rounded-smctl hover:bg-[var(--st-stone)]"
                aria-label="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 max-h-80 overflow-y-auto space-y-4">
              {/* Current Active Pipeline Stage & Call Status */}
              <div className="relative pl-6 pb-2 border-l-2 border-emerald-500">
                <span className="absolute -left-1.5 top-0 w-3 h-3 rounded-full bg-emerald-500 ring-4 ring-emerald-50" />
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="text-xs font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200">
                      Stage: {stageDisplayName}
                    </span>
                    <span className={`text-xs font-bold px-2 py-0.5 rounded-md ${callClass}`}>
                      Call: {effectiveCall}
                    </span>
                  </div>
                  <span className="text-[11.5px] text-gray-400">Active Now</span>
                </div>
              </div>

              {/* History Items */}
              {history.length > 0 ? (
                history.map((item, idx) => (
                  <div key={idx} className="relative pl-6 pb-4 border-l-2 border-gray-200 last:border-l-transparent">
                    <span className="absolute -left-1.5 top-0 w-3 h-3 rounded-full bg-gray-300 ring-4 ring-white" />
                    <div className="text-xs">
                      <div className="flex items-center gap-1.5 flex-wrap font-semibold text-gray-800">
                        <span className="text-gray-500">{DISPLAY_NAMES[item.from] || item.from}</span>
                        <ArrowRight className="w-3 h-3 text-gray-400" />
                        <span className="text-gray-900">{DISPLAY_NAMES[item.to] || item.to}</span>
                      </div>
                      <div className="flex items-center gap-2 mt-1 text-[12.5px] text-gray-400">
                        <span>{formatDeterministicDateTime(item.changedAt)}</span>
                        {item.changedBy && (
                          <span className="flex items-center gap-1">
                            <User className="w-2.5 h-2.5" />
                            <span>{item.changedBy}</span>
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                ))
              ) : (
                <div className="text-xs text-gray-500 italic pl-6">
                  {initialPastStatus ? `Previously transitioned from "${DISPLAY_NAMES[initialPastStatus] || initialPastStatus}".` : "No previous stage transitions recorded yet."}
                </div>
              )}
            </div>

            <div className="px-5 py-3 border-t border-gray-100 bg-gray-50/50 flex justify-end">
              <button
                type="button"
                onClick={() => setShowHistoryModal(false)}
                className="px-4 py-1.5 text-xs font-semibold bg-gray-900 hover:bg-black text-white rounded-lg transition-colors"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export { LeadStatusDropdown as LeadStatusBadge };
