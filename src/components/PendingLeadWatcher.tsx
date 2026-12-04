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
      className={`fixed inset-0 z-[100] flex items-center justify-center p-3 sm:p-4 transition-colors duration-300 backdrop-blur-xs ${
        flashing
          ? "bg-[#3D2616]/55"
          : "bg-[#241A13]/45"
      }`}
    >
      <div className="st-dialog w-full max-w-xl max-h-[92vh] flex flex-col overflow-hidden animate-in zoom-in-95 duration-200">
        {/* Top Bar with Hairline Tabs & Close (Sheet J-01 / Sheet K-01) */}
        <div className="px-5 pt-3 border-b border-[var(--st-line)] flex items-center justify-between gap-2 bg-[var(--st-field)]">
          <div className="flex items-center gap-5">
            {pendingLeads.length > 0 && (
              <button
                type="button"
                onClick={() => setActiveTab("PENDING")}
                className={`py-3 text-[14.5px] border-b-2 -mb-[1px] transition-colors flex items-center gap-2 cursor-pointer ${
                  currentTab === "PENDING"
                    ? "border-[var(--st-walnut)] text-[var(--st-walnut)] font-bold"
                    : "border-transparent text-[var(--st-ink-2)] hover:text-[var(--st-ink)] font-medium"
                }`}
              >
                <span>New leads</span>
                <span className={`text-[12.5px] px-2 py-0.5 rounded-chip font-bold tabular-nums ${
                  currentTab === "PENDING" ? "bg-[var(--st-walnut)] text-[var(--st-paper)]" : "bg-[var(--st-stone)] text-[var(--st-ink-2)]"
                }`}>
                  {pendingLeads.length}
                </span>
              </button>
            )}
            {rnrLeads.length > 0 && (
              <button
                type="button"
                onClick={() => setActiveTab("RNR")}
                className={`py-3 text-[14.5px] border-b-2 -mb-[1px] transition-colors flex items-center gap-2 cursor-pointer ${
                  currentTab === "RNR"
                    ? "border-[var(--st-walnut)] text-[var(--st-walnut)] font-bold"
                    : "border-transparent text-[var(--st-ink-2)] hover:text-[var(--st-ink)] font-medium"
                }`}
              >
                <span>RNR redials</span>
                <span className={`text-[12.5px] px-2 py-0.5 rounded-chip font-bold tabular-nums ${
                  currentTab === "RNR" ? "bg-[var(--st-warning-bg)] text-[var(--st-warning)]" : "bg-[var(--st-stone)] text-[var(--st-ink-2)]"
                }`}>
                  {rnrLeads.length}
                </span>
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={handleCloseSnooze15}
            className="w-9 h-9 rounded-smctl text-[var(--st-ink-2)] hover:text-[var(--st-walnut)] hover:bg-[var(--st-stone)] flex items-center justify-center transition-colors shrink-0 cursor-pointer mb-1"
            title="Snooze popup for 15 minutes"
            aria-label="Close and remind in 15 minutes"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Header */}
        <div className="px-5 sm:px-6 pt-5 pb-3 text-left border-b border-[var(--st-line)] bg-[var(--st-paper)]">
          {isRnrTab ? (
            <>
              <div className="inline-flex items-center px-2.5 py-1 rounded-chip text-[12.5px] font-semibold bg-[var(--st-warning-bg)] text-[var(--st-ink)] border border-[#8A5A00]/25 mb-2">
                <Clock className="w-3 h-3 mr-1.5 text-[var(--st-warning)]" />
                {slotLabel}
              </div>
              <h2 className="text-[20px] sm:text-[22px] font-bold text-[var(--st-ink)] tracking-[-0.01em] tabular-nums">
                RNR redial queue ({rnrLeads.length})
              </h2>
              <p className="text-[14.5px] text-[var(--st-ink-2)] mt-1">
                All due unanswered leads in one scrollable list — call, snooze, or pass.
              </p>
            </>
          ) : (
            <>
              <div className="inline-flex items-center px-2.5 py-1 rounded-chip text-[12.5px] font-semibold bg-[var(--st-walnut)] text-[var(--st-paper)] mb-2">
                <span className="w-1.5 h-1.5 rounded-full bg-[var(--st-saffron)] mr-1.5" />
                New assignment
              </div>
              <h2 className="text-[20px] sm:text-[22px] font-bold text-[var(--st-ink)] tracking-[-0.01em] tabular-nums">
                New leads assigned ({pendingLeads.length})
              </h2>
              <p className="text-[14.5px] text-[var(--st-ink-2)] mt-1">
                Incoming leads awaiting first response — call, snooze, or accept all below.
              </p>
            </>
          )}
        </div>

        {/* Unified Scrollable Leads List */}
        <div className="flex-1 overflow-y-auto px-5 sm:px-6 py-4 space-y-3 max-h-[46vh] bg-[var(--st-paper)]">
          {currentList.map((lead) => {
            const isBusy = busyId === lead.id || bulkBusy;
            return (
              <div
                key={lead.id}
                className="bg-[var(--st-field)] rounded-lgctl border-[1.5px] border-[var(--st-line)] p-3.5 transition-colors hover:border-[var(--st-line-strong)]"
              >
                <div className="flex items-start justify-between gap-2 mb-2.5">
                  <div className="min-w-0 flex-1">
                    <div className="font-bold text-[16px] text-[var(--st-ink)] flex items-center gap-2 truncate">
                      <User className="w-4 h-4 text-[var(--st-walnut)] shrink-0" strokeWidth={1.6} />
                      <span className="truncate">{lead.name}</span>
                    </div>
                    <div className="flex items-center gap-3 text-[13.5px] text-[var(--st-ink-2)] font-medium mt-1 flex-wrap">
                      <span className="flex items-center gap-1 font-semibold text-[var(--st-ink)] tabular-nums">
                        <Phone className="w-3.5 h-3.5 text-[var(--st-ink-2)]" strokeWidth={1.6} />
                        {lead.phone || "--"}
                      </span>
                      {lead.city && (
                        <span className="flex items-center gap-1 text-[var(--st-ink-2)]">
                          <MapPin className="w-3.5 h-3.5 text-[var(--st-ink-2)]" strokeWidth={1.6} />
                          {lead.city}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Stage & Call Badges */}
                  <div className="flex items-center gap-1.5 flex-wrap justify-end shrink-0">
                    {isRnrTab ? (
                      <>
                        {lead.status && (
                          <span className="bg-[var(--st-stone)] text-[var(--st-ink)] text-[12.5px] font-semibold px-2 py-0.5 rounded-chip border border-[var(--st-line)]">
                            {lead.status}
                          </span>
                        )}
                        <span className="bg-[var(--st-warning-bg)] text-[var(--st-ink)] text-[12.5px] font-semibold px-2 py-0.5 rounded-chip border border-[#8A5A00]/25">
                          RNR
                        </span>
                      </>
                    ) : (
                      <span className="bg-[var(--st-walnut)] text-[var(--st-paper)] text-[12.5px] font-semibold px-2 py-0.5 rounded-chip">
                        {lead.source || "New"}
                      </span>
                    )}
                  </div>
                </div>

                {/* Per-Lead Quick Actions */}
                <div className="flex items-center justify-between gap-2 pt-2 border-t border-[var(--st-line)]">
                  <Link
                    href={`/leads/${lead.id}`}
                    onClick={() => handleCloseSnooze15()}
                    className="ub sec text-[13.5px] min-h-[36px]"
                  >
                    Open details
                  </Link>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() =>
                        isRnrTab ? handlePassRnr(lead) : handlePassPending(lead)
                      }
                      className="px-2.5 h-9 rounded-chip bg-[var(--st-danger-bg)] hover:bg-[#f6d3d0] text-[var(--st-danger)] text-[13.5px] font-bold transition-colors disabled:opacity-50 cursor-pointer"
                    >
                      {isBusy ? <Loader2 className="w-3 h-3 animate-spin" /> : "Pass"}
                    </button>

                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() =>
                        isRnrTab ? handleSnoozeRnr(lead) : handleSnoozePending(lead)
                      }
                      className="px-2.5 h-9 rounded-chip bg-[var(--st-stone)] hover:bg-[#e5dfd6] text-[var(--st-walnut)] border border-[var(--st-line-strong)] text-[13.5px] font-semibold transition-colors disabled:opacity-50 cursor-pointer"
                    >
                      Snooze 15m
                    </button>

                    {lead.phone && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() =>
                          isRnrTab ? handleCallRnr(lead) : handleCallPending(lead)
                        }
                        className="ub text-[14.5px] min-h-[36px] px-2"
                      >
                        Call now
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Footer Bulk Controls · Way out bottom right / Primary underlined (Sheet K-01) */}
        <div className="px-5 sm:px-6 py-3 bg-[var(--st-field)] border-t border-[var(--st-line)] flex flex-wrap items-center justify-between gap-3">
          {isRnrTab ? (
            <>
              <Link
                href="/leads?callStatus=RNR"
                onClick={() => handleCloseSnooze15()}
                className="ub sec text-[14.5px]"
              >
                View all RNR
              </Link>
              <div className="flex items-center gap-4 ml-auto">
                <button
                  type="button"
                  disabled={bulkBusy}
                  onClick={handleBulkPassRnr}
                  className="ub danger text-[14.5px]"
                >
                  Pass all slot
                </button>
                <button
                  type="button"
                  disabled={bulkBusy}
                  onClick={handleBulkSnoozeRnr}
                  className="ub text-[15.5px]"
                >
                  Snooze all 15m
                </button>
              </div>
            </>
          ) : (
            <>
              <button
                type="button"
                disabled={bulkBusy}
                onClick={handleBulkAcceptPending}
                className="ub"
              >
                Accept all ({pendingLeads.length})
              </button>
              <button
                type="button"
                onClick={handleCloseSnooze15}
                className="ub sec ml-auto"
              >
                Remind in 15 mins
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
