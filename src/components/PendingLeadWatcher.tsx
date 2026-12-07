"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  getPendingAlertsForUser,
  acceptLead,
  acceptAllLeads,
  escalateLead,
  acceptAndScheduleCall,
  dismissRnrAlert,
  dismissAllRnrAlerts,
  snoozeRnrLead,
  snoozeAllRnrLeads,
} from "@/app/actions/leadActions";
import {
  User,
  Phone,
  MapPin,
  Loader2,
  AlertCircle,
  Clock,
  PhoneMissed,
  ExternalLink,
  CheckCircle2,
  X,
} from "lucide-react";
import { triggerSmartCall } from "@/components/SmartCallManager";
import { AlertNotificationManager } from "@/lib/alertNotifier";

export default function PendingLeadWatcher({ userId }: { userId?: string }) {
  const [pendingLeads, setPendingLeads] = useState<any[]>([]);
  const [rnrLeads, setRnrLeads] = useState<any[]>([]);
  const [activeTab, setActiveTab] = useState<"PENDING" | "RNR">("PENDING");
  const [flashing, setFlashing] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [bulkBusy, setBulkBusy] = useState(false);

  const SNOOZE_KEY = "telecrm_pending_rnr_popup_snooze_until";

  useEffect(() => {
    let pollingTimer: NodeJS.Timeout;

    const checkAlerts = async () => {
      if (busyId || bulkBusy) return;
      if (typeof window !== "undefined") {
        if (localStorage.getItem("active_crm_call")) return;
        const snoozedUntil = Number(sessionStorage.getItem(SNOOZE_KEY) || 0);
        if (Date.now() < snoozedUntil) return;
      }

      try {
        const res = await getPendingAlertsForUser();
        const nextPending = res?.pendingLeads || [];
        const nextRnr = res?.rnrLeads || [];
        setPendingLeads(nextPending);
        setRnrLeads(nextRnr);

        if (nextPending.length > 0 && nextRnr.length === 0) {
          setActiveTab("PENDING");
        } else if (nextRnr.length > 0 && nextPending.length === 0) {
          setActiveTab("RNR");
        }

        if (nextPending.length === 0 && nextRnr.length === 0) {
          AlertNotificationManager.dismissEqualAlert();
        }
      } catch (err) {
        console.warn("PendingLeadWatcher background check skipped:", err);
      }
    };

    checkAlerts();
    pollingTimer = setInterval(checkAlerts, 35000);
    return () => clearInterval(pollingTimer);
  }, [busyId, bulkBusy]);

  const totalAlerts = pendingLeads.length + rnrLeads.length;

  useEffect(() => {
    if (totalAlerts === 0) {
      AlertNotificationManager.dismissEqualAlert();
      return;
    }

    const showingRnr =
      (activeTab === "RNR" && rnrLeads.length > 0) || pendingLeads.length === 0;
    const title = showingRnr ? "🔔 RNR REDIAL ALERTS!" : "🚨 NEW LEADS ASSIGNED!";
    const body = showingRnr
      ? `${rnrLeads.length} unanswered lead${rnrLeads.length > 1 ? "s" : ""} ready for redial slot.`
      : `${pendingLeads.length} new lead${pendingLeads.length > 1 ? "s" : ""} waiting in your queue.`;
    const tag = showingRnr ? "rnr_alert" : "pending_lead";
    const titleFlashText = showingRnr ? "RNR REDIAL DUE!" : "NEW LEADS ASSIGNED!";

    AlertNotificationManager.dispatchEqualAlert({ title, body, tag, titleFlashText });

    const flashTimer = setInterval(() => {
      setFlashing((f) => !f);
      AlertNotificationManager.dispatchEqualAlert({ title, body, tag, titleFlashText });
    }, 4000);

    return () => {
      clearInterval(flashTimer);
      AlertNotificationManager.dismissEqualAlert();
    };
  }, [totalAlerts, activeTab, pendingLeads.length, rnrLeads.length]);

  const handleCloseSnooze15 = async () => {
    AlertNotificationManager.dismissEqualAlert();
    if (typeof window !== "undefined") {
      sessionStorage.setItem(SNOOZE_KEY, (Date.now() + 15 * 60 * 1000).toString());
    }
    setPendingLeads([]);
    setRnrLeads([]);
  };

  // Single RNR actions
  const handlePassRnr = async (lead: any) => {
    setBusyId(lead.id);
    try {
      await dismissRnrAlert(lead.id, lead.rnrSlotId);
      setRnrLeads((prev) => prev.filter((l) => l.id !== lead.id));
    } finally {
      setBusyId(null);
    }
  };

  const handleSnoozeRnr = async (lead: any) => {
    setBusyId(lead.id);
    try {
      await snoozeRnrLead(lead.id, 15);
      setRnrLeads((prev) => prev.filter((l) => l.id !== lead.id));
    } finally {
      setBusyId(null);
    }
  };

  const handleCallRnr = async (lead: any) => {
    setBusyId(lead.id);
    try {
      await dismissRnrAlert(lead.id, lead.rnrSlotId);
      setRnrLeads((prev) => prev.filter((l) => l.id !== lead.id));
      triggerSmartCall(lead.id, lead.name, lead.phone);
    } finally {
      setBusyId(null);
    }
  };

  // Single Pending Lead actions
  const handleCallPending = async (lead: any) => {
    setBusyId(lead.id);
    try {
      await acceptLead(lead.id);
      setPendingLeads((prev) => prev.filter((l) => l.id !== lead.id));
      triggerSmartCall(lead.id, lead.name, lead.phone);
    } finally {
      setBusyId(null);
    }
  };

  const handleSnoozePending = async (lead: any) => {
    setBusyId(lead.id);
    try {
      await acceptAndScheduleCall(lead.id, 15);
      if (typeof window !== "undefined") {
        window.dispatchEvent(new CustomEvent("followup_scheduled", { detail: { leadId: lead.id } }));
      }
      setPendingLeads((prev) => prev.filter((l) => l.id !== lead.id));
    } finally {
      setBusyId(null);
    }
  };

  const handlePassPending = async (lead: any) => {
    setBusyId(lead.id);
    try {
      await escalateLead(lead.id, true);
      setPendingLeads((prev) => prev.filter((l) => l.id !== lead.id));
    } finally {
      setBusyId(null);
    }
  };

  // Bulk actions
  const handleBulkPassRnr = async () => {
    if (rnrLeads.length === 0 || bulkBusy) return;
    setBulkBusy(true);
    try {
      const slotId = rnrLeads[0]?.rnrSlotId || "";
      await dismissAllRnrAlerts(
        rnrLeads.map((l) => l.id),
        slotId
      );
      setRnrLeads([]);
    } finally {
      setBulkBusy(false);
    }
  };

  const handleBulkSnoozeRnr = async () => {
    if (rnrLeads.length === 0 || bulkBusy) return;
    setBulkBusy(true);
    try {
      await snoozeAllRnrLeads(
        rnrLeads.map((l) => l.id),
        15
      );
      setRnrLeads([]);
    } finally {
      setBulkBusy(false);
    }
  };

  const handleBulkAcceptPending = async () => {
    if (!userId || pendingLeads.length === 0 || bulkBusy) return;
    setBulkBusy(true);
    try {
      await acceptAllLeads(userId);
      setPendingLeads([]);
    } finally {
      setBulkBusy(false);
    }
  };

  if (totalAlerts === 0) return null;

  const currentTab: "PENDING" | "RNR" =
    pendingLeads.length > 0 && rnrLeads.length > 0
      ? activeTab
      : rnrLeads.length > 0
      ? "RNR"
      : "PENDING";

  const isRnrTab = currentTab === "RNR";
  const currentList = isRnrTab ? rnrLeads : pendingLeads;
  const slotLabel = rnrLeads[0]?.rnrSlotLabel || "Scheduled Redial Slot";

  return (
    <div
      className={`fixed inset-0 z-[100] flex items-center justify-center p-3 sm:p-4 transition-colors duration-300 backdrop-blur-sm ${
        flashing
          ? isRnrTab
            ? "bg-amber-500/35"
            : "bg-emerald-600/40"
          : "bg-black/45"
      }`}
    >
      <div className="bg-white w-full max-w-xl max-h-[92vh] rounded-2xl shadow-2xl border border-gray-100 flex flex-col overflow-hidden animate-in zoom-in-95 duration-200">
        {/* Top Bar with Tabs & Close */}
        <div className="px-4 sm:px-5 pt-4 pb-3 border-b border-gray-100 flex items-center justify-between gap-2 bg-gray-50/70">
          <div className="flex items-center gap-1.5">
            {pendingLeads.length > 0 && (
              <button
                type="button"
                onClick={() => setActiveTab("PENDING")}
                className={`px-2.5 sm:px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                  currentTab === "PENDING"
                    ? "bg-white text-emerald-700 shadow-xs border border-emerald-200"
                    : "text-gray-600 hover:bg-white/60"
                }`}
              >
                <span>🚨 New Leads</span>
                <span className="bg-emerald-100 text-emerald-800 text-[10px] px-1.5 py-0.2 rounded-full font-black">
                  {pendingLeads.length}
                </span>
              </button>
            )}
            {rnrLeads.length > 0 && (
              <button
                type="button"
                onClick={() => setActiveTab("RNR")}
                className={`px-2.5 sm:px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                  currentTab === "RNR"
                    ? "bg-white text-amber-800 shadow-xs border border-amber-200"
                    : "text-gray-600 hover:bg-white/60"
                }`}
              >
                <span>🔔 RNR Redials</span>
                <span className="bg-amber-100 text-amber-900 text-[10px] px-1.5 py-0.2 rounded-full font-black">
                  {rnrLeads.length}
                </span>
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={handleCloseSnooze15}
            className="w-8 h-8 rounded-full bg-gray-100 hover:bg-gray-200 text-gray-500 hover:text-gray-800 flex items-center justify-center transition-colors shrink-0 cursor-pointer"
            title="Snooze popup for 15 minutes"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Header */}
        <div className="px-4 sm:px-6 pt-4 pb-3 text-center">
          <div className="flex items-center justify-center mb-2.5">
            <div
              className={`w-12 h-12 sm:w-14 sm:h-14 rounded-full flex items-center justify-center relative ${
                isRnrTab ? "bg-amber-100 text-amber-600" : "bg-red-100 text-red-600"
              }`}
            >
              {isRnrTab ? (
                <PhoneMissed className="w-6 h-6 sm:w-7 sm:h-7 animate-pulse" />
              ) : (
                <AlertCircle className="w-6 h-6 sm:w-7 sm:h-7 animate-pulse" />
              )}
              <span
                className={`absolute -top-1 -right-1 w-5 h-5 rounded-full text-white text-[10px] font-black flex items-center justify-center ${
                  isRnrTab ? "bg-amber-600" : "bg-red-600"
                }`}
              >
                {currentList.length}
              </span>
            </div>
          </div>

          {isRnrTab ? (
            <>
              <div className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-100 text-amber-800 border border-amber-200 mb-1.5">
                <Clock className="w-3 h-3 mr-1 text-amber-600" />
                {slotLabel}
              </div>
              <h2 className="text-lg sm:text-xl font-black text-gray-900">
                🔔 RNR REDIAL QUEUE ({rnrLeads.length})
              </h2>
              <p className="text-xs text-amber-700 font-medium mt-0.5">
                All due unanswered leads in one scrollable list — call, snooze, or pass quickly.
              </p>
            </>
          ) : (
            <>
              <h2 className="text-lg sm:text-xl font-black text-gray-900">
                🚨 NEW LEADS ASSIGNED ({pendingLeads.length})
              </h2>
              <p className="text-xs text-gray-600 font-medium mt-0.5">
                Incoming leads awaiting first response — call, snooze, or accept all below.
              </p>
            </>
          )}
        </div>

        {/* Unified Scrollable Leads List */}
        <div className="flex-1 overflow-y-auto px-4 sm:px-6 pb-3 space-y-2.5 max-h-[46vh]">
          {currentList.map((lead) => {
            const isBusy = busyId === lead.id || bulkBusy;
            return (
              <div
                key={lead.id}
                className={`rounded-xl border p-3 sm:p-3.5 transition-all ${
                  isRnrTab
                    ? "bg-amber-50/50 border-amber-200/80"
                    : "bg-gray-50/90 border-gray-200/90"
                }`}
              >
                <div className="flex items-start justify-between gap-2 mb-2">
                  <div className="min-w-0 flex-1">
                    <div className="font-bold text-sm text-gray-900 flex items-center gap-1.5 truncate">
                      <User className="w-3.5 h-3.5 text-[#4f46e5] shrink-0" />
                      <span className="truncate">{lead.name}</span>
                    </div>
                    <div className="flex items-center gap-3 text-[11px] text-gray-600 font-medium mt-1 flex-wrap">
                      <span className="flex items-center gap-1 font-mono font-semibold text-gray-800">
                        <Phone className="w-3 h-3 text-gray-400" />
                        {lead.phone || "--"}
                      </span>
                      {lead.city && (
                        <span className="flex items-center gap-1 text-gray-500">
                          <MapPin className="w-3 h-3 text-gray-400" />
                          {lead.city}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Stage & Call Badges */}
                  <div className="flex items-center gap-1 flex-wrap justify-end shrink-0">
                    {isRnrTab ? (
                      <>
                        {lead.status && (
                          <span className="bg-teal-100 text-teal-900 text-[10px] font-bold px-2 py-0.5 rounded-full border border-teal-200">
                            {lead.status}
                          </span>
                        )}
                        <span className="bg-amber-100 text-amber-900 text-[10px] font-extrabold px-2 py-0.5 rounded-full border border-amber-300">
                          RNR
                        </span>
                      </>
                    ) : (
                      <span className="bg-purple-100 text-purple-800 text-[10px] font-bold px-2 py-0.5 rounded-full">
                        {lead.source || "NEW"}
                      </span>
                    )}
                  </div>
                </div>

                {/* Per-Lead Quick Actions */}
                <div className="flex items-center justify-between gap-2 pt-2 border-t border-gray-200/70">
                  <Link
                    href={`/leads/${lead.id}`}
                    onClick={() => handleCloseSnooze15()}
                    className="inline-flex items-center text-[11px] font-bold text-[#4f46e5] hover:underline"
                  >
                    Open <ExternalLink className="w-3 h-3 ml-1" />
                  </Link>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() =>
                        isRnrTab ? handlePassRnr(lead) : handlePassPending(lead)
                      }
                      className="px-2.5 py-1 rounded-lg bg-red-50 hover:bg-red-100 text-red-600 text-[11px] font-bold border border-red-200 transition-colors disabled:opacity-50 cursor-pointer"
                    >
                      {isBusy ? <Loader2 className="w-3 h-3 animate-spin" /> : "PASS"}
                    </button>

                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() =>
                        isRnrTab ? handleSnoozeRnr(lead) : handleSnoozePending(lead)
                      }
                      className="px-2.5 py-1 rounded-lg bg-blue-500 hover:bg-blue-600 text-white text-[11px] font-bold transition-colors disabled:opacity-50 cursor-pointer"
                    >
                      SNOOZE 15m
                    </button>

                    {lead.phone && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() =>
                          isRnrTab ? handleCallRnr(lead) : handleCallPending(lead)
                        }
                        className="px-3 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold inline-flex items-center gap-1 shadow-xs transition-colors disabled:opacity-50 cursor-pointer"
                      >
                        <Phone className="w-3 h-3" />
                        CALL
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Footer Bulk Controls */}
        <div className="px-4 sm:px-6 py-3 bg-gray-50 border-t border-gray-200 flex flex-wrap items-center justify-between gap-2">
          {isRnrTab ? (
            <>
              <Link
                href="/leads?callStatus=RNR"
                onClick={() => handleCloseSnooze15()}
                className="text-xs font-bold text-[#4f46e5] hover:underline inline-flex items-center gap-1"
              >
                View All RNR in Table <ExternalLink className="w-3 h-3" />
              </Link>
              <div className="flex items-center gap-2 ml-auto">
                <button
                  type="button"
                  disabled={bulkBusy}
                  onClick={handleBulkPassRnr}
                  className="px-3 py-1.5 rounded-lg bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 text-xs font-bold transition-colors disabled:opacity-50 cursor-pointer"
                >
                  Pass All Slot
                </button>
                <button
                  type="button"
                  disabled={bulkBusy}
                  onClick={handleBulkSnoozeRnr}
                  className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold transition-colors disabled:opacity-50 cursor-pointer"
                >
                  Snooze All 15m
                </button>
              </div>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={handleCloseSnooze15}
                className="text-xs font-bold text-gray-500 hover:text-gray-800 underline cursor-pointer"
              >
                Remind in 15 mins
              </button>
              <button
                type="button"
                disabled={bulkBusy}
                onClick={handleBulkAcceptPending}
                className="px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1.5 transition-colors disabled:opacity-50 cursor-pointer ml-auto"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                Accept All ({pendingLeads.length})
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
