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
  const stageClass = LEAD_STATUS_COLORS[stageClean] ?? LEAD_STATUS_COLORS[effectiveStage] ?? "bg-gray-500 text-white";
  const stageDisplayName = DISPLAY_NAMES[stageClean] || stageClean;

  // Call Status colors
  const callClass = CALL_STATUS_COLORS[effectiveCall] ?? "bg-slate-100 text-slate-700 border border-slate-200";

  return (
    <div className="mt-1.5 mb-2 flex items-center flex-wrap gap-2 relative">
      {/* 1. PIPELINE STAGE BADGE (Automated Milestone) */}
      <span
        title={`Pipeline Stage: ${stageDisplayName}`}
        className={`inline-flex items-center px-2.5 py-1 rounded-md text-xs font-bold tracking-wide shadow-xs ${stageClass}`}
      >
        <span className="w-1.5 h-1.5 rounded-full bg-white mr-1.5 opacity-90 animate-pulse" />
        <span>Stage: {stageDisplayName}</span>
      </span>

      {/* 2. CALL STATUS BADGE (Reachability) */}
      <span
        title={`Call Status: ${effectiveCall}`}
        className={`inline-flex items-center text-xs px-2.5 py-1 rounded-md shadow-2xs font-bold ${callClass}`}
      >
        <PhoneCall className="w-3 h-3 mr-1.5 opacity-80" />
        <span>Call: {effectiveCall}</span>
      </span>

      {/* 3. STATUS HISTORY TRIGGER */}
      {(history.length > 0 || statusChangedAt) && (
        <button
          type="button"
          onClick={() => setShowHistoryModal(true)}
          className="inline-flex items-center text-[11px] font-semibold text-indigo-600 hover:text-indigo-800 bg-indigo-50/70 hover:bg-indigo-100/70 border border-indigo-200/70 px-2 py-0.5 rounded-md transition-colors"
          title="View full status transition history"
        >
          <Clock className="w-3 h-3 mr-1" />
          <span>History {history.length > 0 ? `(${history.length})` : ""}</span>
        </button>
      )}

      {/* 4. STATUS HISTORY MODAL */}
      {showHistoryModal && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-xs flex items-center justify-center z-[99999] p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full overflow-hidden border border-gray-100 flex flex-col">
            <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between bg-gray-50/50">
              <div className="flex items-center space-x-2">
                <div className="w-7 h-7 rounded-lg bg-indigo-50 text-[#4f46e5] flex items-center justify-center">
                  <History className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-gray-900 leading-none">Status Audit Trail</h3>
                  <p className="text-[11px] text-gray-500 mt-0.5">Timeline of past and current statuses</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowHistoryModal(false)}
                className="p-1 text-gray-400 hover:text-gray-600 rounded-lg hover:bg-gray-100"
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
                  <span className="text-[10px] text-gray-400">Active Now</span>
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
                      <div className="flex items-center gap-2 mt-1 text-[11px] text-gray-400">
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
