"use client";
import DailyReportModal from "./DailyReportModal";
import SiteVisitExecutiveCard from "./SiteVisitExecutiveCard";
import SiteVisitorWorkdesk from "./SiteVisitorWorkdesk";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { Settings, RefreshCw, ChevronDown, CheckCircle, XCircle, TrendingUp, Users, User, PhoneCall, Calendar, X, Download, Clock, MapPin, FileText, BarChart3, Sparkles, MessageSquare, AlertTriangle, ArrowRight, CheckCircle2, ChevronRight, PhoneForwarded, FileSpreadsheet, Loader2 } from "lucide-react";
import { acceptLead, rejectLead, acceptAllLeads, rejectAllLeads } from "@/app/actions/leadActions";
import { getUserActivityLogs } from "@/app/actions/activityActions";
import { triggerSmartCall } from "@/components/SmartCallManager";
import { downloadDetailedExcelReport, downloadDetailedCsvReport } from "@/lib/exportDetailedReport";
import { getEffectivePipelineStage, getEffectiveCallStatus } from "@/lib/constants";

type Lead = {
  id: string;
  name: string;
  phone: string | null;
  source: string | null;
  status: string | null;
  callStatus?: string | null;
  assignedTo?: { name: string | null } | null;
  createdAt: Date;
};

type StatusStat = { label: string; count: number; percent: string };
type TeamMember = { id?: string; initials: string; name: string; calls: number; duration: string; revenue: string; activeMinutes?: number };

type Props = {
  pendingLeads: Lead[];
  allLeads: Lead[];
  hotLeads?: (Lead & { computedScore?: number })[];
  scheduledLeads?: any[];
  statusBreakdown: StatusStat[];
  teamActivity: TeamMember[];
  totalLeads: number;
  userId: string;
  userRole?: string;
  userName?: string;
};

import { LEAD_STATUS_COLORS } from "@/lib/constants";

const STATUS_BAR_COLORS = [
  "bg-[#E8891E]", // Saffron (lead series)
  "bg-[#1E5AA0]", // Lapis
  "bg-[#1F7A45]", // Leaf
  "bg-[#D9412B]", // Vermilion
  "bg-[#3AAFC0]", // Lagoon
  "bg-[#C99A2E]", // Ochre (charts only)
];

export default function DashboardClient({ pendingLeads, allLeads, hotLeads = [], scheduledLeads = [], statusBreakdown, teamActivity, totalLeads, userId, userRole, userName }: Props) {
  const [activeTab, setActiveTab] = useState<"default" | "pending">(pendingLeads.length > 0 ? "pending" : "default");
  const [pending, setPending] = useState(pendingLeads);
  const [selectedUserReport, setSelectedUserReport] = useState<string | null>(null);
  const [showDailyReport, setShowDailyReport] = useState(false);
  const [showReportDropdown, setShowReportDropdown] = useState(false);
  const [downloadingReport, setDownloadingReport] = useState<string | null>(null);
  const [callerTaskTab, setCallerTaskTab] = useState<"TODAY" | "UPCOMING">("TODAY");
  const [loadingId, setLoadingId] = useState<string | null>(null);
  const [bulkLoading, setBulkLoading] = useState<"accept" | "reject" | null>(null);

  const isAdmin = userRole === "ADMIN" || userRole === "ROOT";
  const isSiteVisitor = userRole === "SITE_VISITOR";

  if (isSiteVisitor) {
    return (
      <SiteVisitorWorkdesk
        allLeads={allLeads}
        userId={userId}
        userName={userName}
      />
    );
  }

  if (!isAdmin) {
    const myActivity = teamActivity.find(m => (m.id && m.id === userId) || m.name === userName);
    const myInitials = userName?.split(" ").map(p => p[0]).join("").slice(0, 2).toUpperCase() || "ME";
    
    // Categorize Caller Tasks:
    // Only active leads assigned to this caller
    const callerAssigned = allLeads.filter(l => 
      (l as any).assignedToId === userId && 
      !['JUNK', 'LOST', 'NOT_INTERESTED', 'WON'].includes(l.status || 'NEW')
    );

    const now = new Date();
    const nowTime = now.getTime();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0).getTime();
    const endOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999).getTime();
    const TWENTY_FOUR_HOURS_MS = 24 * 60 * 60 * 1000;

    const todayTasks: any[] = [];
    const upcomingTasks: any[] = [];

    callerAssigned.forEach((lead: any) => {
      const sLower = (lead.status || '').trim().toLowerCase();
      const cf = lead.customFields || {};
      const isFollowUp = sLower === 'follow up' || sLower === 'followup';
      const isConvertedOrJunk = ['won', 'advance recieved', 'pay pending', 'junk', 'lost', 'job enquiry', 'just curious', 'hold'].includes(sLower);
      const isSiteVisit = sLower === 'site visit scheduled' || sLower === 'site visit rescheduled' || sLower === 'site visit schedules' || sLower === 'site visit recheduled';
      const isFresh = sLower === 'fresh' || sLower === 'pending' || sLower === 'new';

      // Determine when this lead entered its current status
      const possibleTimestamps: number[] = [new Date(lead.createdAt).getTime()];
      if (cf.statusChangedAt) possibleTimestamps.push(new Date(cf.statusChangedAt).getTime());
      if (cf.quotation?.timestamp) possibleTimestamps.push(new Date(cf.quotation.timestamp).getTime());
      if (cf.siteVisit?.timestamp) possibleTimestamps.push(new Date(cf.siteVisit.timestamp).getTime());
      if (cf.siteVisit?.verifiedAt) possibleTimestamps.push(new Date(cf.siteVisit.verifiedAt).getTime());
      const latestHumanNote = Array.isArray(lead.notes) ? lead.notes.find((n: any) => !n.content?.startsWith("[SYSTEM:")) : null;
      if (latestHumanNote?.createdAt) possibleTimestamps.push(new Date(latestHumanNote.createdAt).getTime());
      if (lead.calls?.[0]?.createdAt) possibleTimestamps.push(new Date(lead.calls[0].createdAt).getTime());
      const validTimestamps = possibleTimestamps.filter(t => !isNaN(t) && t > 0);
      const statusTimestamp = validTimestamps.length > 0 ? Math.max(...validTimestamps) : new Date(lead.createdAt).getTime();

      // Check exemptions for auto follow-up
      const hasFutureFollowUp = cf.followUpDate && new Date(cf.followUpDate).getTime() > nowTime;
      const hasFutureSiteVisit = cf.siteVisit && (cf.siteVisit.type === "Scheduled" || cf.siteVisit.type === "Rescheduled") && cf.siteVisit.date;

      // Only RNR status flags for follow-up after 24 hours if unchanged
      const isAutoFollowUpStatus = (lead.status === "RNR") && !hasFutureFollowUp && !hasFutureSiteVisit;

      const timeInStatus = nowTime - statusTimestamp;
      const timeRemainingUntilAutoFollowUp = TWENTY_FOUR_HOURS_MS - timeInStatus;
      const isAutoFollowUpWithin24Hours = isAutoFollowUpStatus && timeRemainingUntilAutoFollowUp > 0;
      const isAutoFollowUpExpired = isAutoFollowUpStatus && timeRemainingUntilAutoFollowUp <= 0;

      // Scheduled follow-up / site visit
      let scheduledDueDate: number | null = null;
      let taskType = "Follow-up Call";

      if (cf.siteVisit && (cf.siteVisit.type === "Scheduled" || cf.siteVisit.type === "Rescheduled") && cf.siteVisit.date) {
        scheduledDueDate = new Date(`${cf.siteVisit.date}T${cf.siteVisit.time || '12:00'}`).getTime();
        taskType = "Site Visit Follow-up";
      } else if (cf.followUpDate) {
        scheduledDueDate = new Date(cf.followUpDate).getTime();
        taskType = "Follow-up Call";
      }

      if (isAutoFollowUpWithin24Hours) {
        // Lead's status will be changed to follow up automatically within 24 hours -> UPCOMING!
        const autoDueDate = statusTimestamp + TWENTY_FOUR_HOURS_MS;
        const minsLeft = Math.max(1, Math.round(timeRemainingUntilAutoFollowUp / 60000));
        const hrs = Math.floor(minsLeft / 60);
        const mins = minsLeft % 60;
        const timeRemainingLabel = hrs > 0 ? `${hrs}h ${mins}m` : `${mins}m`;

        const autoDueDateObj = new Date(autoDueDate);
        let hours = autoDueDateObj.getHours();
        const minutes = autoDueDateObj.getMinutes().toString().padStart(2, "0");
        const ampm = hours >= 12 ? "PM" : "AM";
        hours = hours % 12 || 12;
        const autoDueDateStr = `${hours}:${minutes} ${ampm}`;

        upcomingTasks.push({
          ...lead,
          taskType: "Auto Follow-up Pending",
          taskDueDate: autoDueDate,
          isAutoFollowUp: true,
          timeRemainingLabel,
          autoDueDateStr
        });
      } else if (scheduledDueDate && scheduledDueDate > endOfToday) {
        // Scheduled task for future days -> UPCOMING!
        upcomingTasks.push({
          ...lead,
          taskType,
          taskDueDate: scheduledDueDate,
          isUpcoming: true
        });
      } else if (isFollowUp || isAutoFollowUpExpired || lead.assignedStatus === 'PENDING') {
        // Scheduled for today, past due, expired auto-followup, or fresh pending -> TODAY!
        const dueTime = scheduledDueDate || (isAutoFollowUpExpired ? (statusTimestamp + TWENTY_FOUR_HOURS_MS) : nowTime);
        todayTasks.push({
          ...lead,
          taskType,
          taskDueDate: dueTime,
          isToday: true
        });
      }
    });

    // Sort todayTasks: earlier due dates (including past-due) first, then newly assigned
    todayTasks.sort((a, b) => {
      const aTime = a.taskDueDate || (a.createdAt ? new Date(a.createdAt).getTime() : 0);
      const bTime = b.taskDueDate || (b.createdAt ? new Date(b.createdAt).getTime() : 0);
      return aTime - bTime;
    });

    // Sort upcomingTasks: earlier due dates first
    upcomingTasks.sort((a, b) => {
      const aTime = a.taskDueDate ? new Date(a.taskDueDate).getTime() : 0;
      const bTime = b.taskDueDate ? new Date(b.taskDueDate).getTime() : 0;
      return aTime - bTime;
    });

    const activeList = callerTaskTab === "UPCOMING" ? upcomingTasks : todayTasks;

    return (
      <div className="p-4 md:p-8 max-w-[1240px] mx-auto space-y-6">
        
        {/* Header with Quick Actions */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[var(--st-line)] pb-4">
          <div>
            <h1 className="text-[28px] sm:text-[32px] leading-[1.15] font-bold text-[var(--st-ink)] tracking-[-0.01em] flex items-center gap-2">
              Caller daily workdesk
            </h1>
            <p className="text-[15.5px] text-[var(--st-ink-2)] mt-1">
              Complete your daily call tasks. Carried-over and scheduled tasks appear in your Today&apos;s tasks queue.
            </p>
          </div>
        </div>

        {/* Quick KPI Strip · Figure Cards (Sheet K-01) */}
        <div className="grid grid-cols-3 gap-3 sm:gap-4">
          <div id="tour-calls-stat" className="bg-[var(--st-field)] p-3.5 sm:p-5 rounded-lgctl border-[1.5px] border-[var(--st-line)] flex flex-col justify-between">
            <div className="text-[13.5px] sm:text-[14.5px] font-semibold text-[var(--st-ink-2)]">Calls today</div>
            <div className="text-[24px] sm:text-[34px] leading-none font-bold text-[var(--st-walnut)] mt-2 tabular-nums">{myActivity?.calls || 0}</div>
            <div className="hidden sm:flex items-center gap-1.5 text-[13.5px] text-[var(--st-ink-2)] mt-2">
              <PhoneCall className="w-3.5 h-3.5 text-[var(--st-walnut)]" />
              <span>Logged conversations</span>
            </div>
          </div>

          <div className="bg-[var(--st-field)] p-3.5 sm:p-5 rounded-lgctl border-[1.5px] border-[var(--st-line)] flex flex-col justify-between">
            <div className="text-[13.5px] sm:text-[14.5px] font-semibold text-[var(--st-ink-2)]">Talk time</div>
            <div className="text-[24px] sm:text-[34px] leading-none font-bold text-[var(--st-ink)] mt-2 tabular-nums">{myActivity?.duration || "0s"}</div>
            <div className="hidden sm:flex items-center gap-1.5 text-[13.5px] text-[var(--st-ink-2)] mt-2">
              <Clock className="w-3.5 h-3.5 text-[var(--st-ink-2)]" />
              <span>Total duration</span>
            </div>
          </div>

          {/* Single Walnut attention card per screen (Sheet K-01) */}
          <div id="tour-today-stat" className="bg-[var(--st-walnut)] text-[var(--st-paper)] p-3.5 sm:p-5 rounded-lgctl border-[1.5px] border-[var(--st-walnut-press)] flex flex-col justify-between st-dark">
            <div className="text-[13.5px] sm:text-[14.5px] font-semibold text-[var(--st-stone-2)]">Due tasks</div>
            <div className="text-[24px] sm:text-[34px] leading-none font-bold text-[var(--st-paper)] mt-2 tabular-nums">{todayTasks.length}</div>
            <div className="hidden sm:flex items-center gap-1.5 text-[13.5px] text-[var(--st-stone-2)] mt-2">
              <span className="w-2 h-2 rounded-full bg-[var(--st-saffron)]" />
              <span>Requires action today</span>
            </div>
          </div>
        </div>

        {/* Main Workdesk: Tasks Queue */}
        <div className="st-card overflow-hidden">
          
          {/* Navigation Tabs · 1px track with 1.5px walnut underline (Sheet J-01) */}
          <div className="px-5 pt-2 border-b border-[var(--st-line)] flex flex-wrap items-center justify-between gap-3 bg-[var(--st-field)]">
            <div className="flex items-center gap-6">
              <button
                id="tour-today-tab"
                onClick={() => setCallerTaskTab("TODAY")}
                className={`py-3 text-[15.5px] transition-colors flex items-center gap-2 border-b-2 -mb-[1px] ${
                  callerTaskTab === "TODAY" 
                    ? "border-[var(--st-walnut)] text-[var(--st-walnut)] font-bold" 
                    : "border-transparent text-[var(--st-ink-2)] hover:text-[var(--st-ink)] font-medium"
                }`}
              >
                <span>Today&apos;s tasks</span>
                <span className={`text-[12.5px] px-2 py-0.5 rounded-chip font-bold tabular-nums ${
                  callerTaskTab === "TODAY" ? "bg-[var(--st-walnut)] text-[var(--st-paper)]" : "bg-[var(--st-stone)] text-[var(--st-ink-2)]"
                }`}>
                  {todayTasks.length}
                </span>
              </button>

              <button
                onClick={() => setCallerTaskTab("UPCOMING")}
                className={`py-3 text-[15.5px] transition-colors flex items-center gap-2 border-b-2 -mb-[1px] ${
                  callerTaskTab === "UPCOMING" 
                    ? "border-[var(--st-walnut)] text-[var(--st-walnut)] font-bold" 
                    : "border-transparent text-[var(--st-ink-2)] hover:text-[var(--st-ink)] font-medium"
                }`}
              >
                <span>Upcoming</span>
                <span className={`text-[12.5px] px-2 py-0.5 rounded-chip font-bold tabular-nums ${
                  callerTaskTab === "UPCOMING" ? "bg-[var(--st-walnut)] text-[var(--st-paper)]" : "bg-[var(--st-stone)] text-[var(--st-ink-2)]"
                }`}>
                  {upcomingTasks.length}
                </span>
              </button>
            </div>

            <div className="text-[13.5px] text-[var(--st-ink-2)] font-medium pb-2">
              Showing <strong className="text-[var(--st-ink)] tabular-nums">{activeList.length}</strong> client{activeList.length !== 1 ? "s" : ""}
            </div>
          </div>

          {/* Tasks List */}
          <div className="divide-y divide-[var(--st-line)]">
            {activeList.length === 0 ? (
              <div className="py-16 text-center text-[var(--st-ink-2)] flex flex-col items-center justify-center">
                <CheckCircle2 className="w-11 h-11 text-[var(--st-success)] mb-3" strokeWidth={1.5} />
                <h4 className="text-[16px] font-bold text-[var(--st-ink)]">All clear in this queue</h4>
                <p className="text-[14.5px] text-[var(--st-ink-2)] mt-1 max-w-sm">
                  {callerTaskTab === "TODAY" 
                    ? "You have completed all scheduled tasks for today." 
                    : "No leads due for automatic follow-up within 24 hours or scheduled upcoming."}
                </p>
              </div>
            ) : (
              activeList.map((lead: any) => {
                const cf = lead.customFields || {};
                let dueDateStr = "Today";
                if (lead.taskDueDate) {
                  const d = new Date(lead.taskDueDate);
                  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
                  const month = months[d.getMonth()];
                  const day = d.getDate();
                  let hours = d.getHours();
                  const minutes = d.getMinutes().toString().padStart(2, "0");
                  const ampm = hours >= 12 ? "pm" : "am";
                  hours = hours % 12 || 12;
                  dueDateStr = `${month} ${day}, ${hours}:${minutes} ${ampm}`;
                }

                return (
                  <div 
                    key={lead.id} 
                    className="p-4 md:p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 transition-colors hover:bg-[var(--st-paper)]"
                  >
                    {/* Client Details */}
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2.5 flex-wrap">
                        <Link 
                          href={`/leads/${lead.id}`} 
                          className="font-bold text-[16px] text-[var(--st-ink)] hover:text-[var(--st-walnut)] truncate underline decoration-[var(--st-line-strong)] decoration-1 underline-offset-4"
                        >
                          {lead.name}
                        </Link>
                        <span className="text-[14.5px] font-semibold text-[var(--st-ink-2)] tabular-nums">
                          {lead.phone || "--"}
                        </span>
                        <span className="text-[12.5px] font-semibold px-2 py-0.5 rounded-chip bg-[var(--st-stone)] text-[var(--st-walnut)] border border-[var(--st-line)]">
                          {lead.status || "Fresh"}
                        </span>
                      </div>

                      {/* Scheduled Time & Task Type */}
                      <div className="text-[14.5px] text-[var(--st-ink-2)] mt-1.5 flex flex-wrap items-center gap-3">
                        {lead.isAutoFollowUp ? (
                          <span suppressHydrationWarning className="flex items-center gap-1.5 font-semibold text-[var(--st-ink)] bg-[var(--st-warning-bg)] border border-[#8A5A00]/20 px-2.5 py-0.5 rounded-chip text-[13.5px] tabular-nums">
                            <Clock className="w-3.5 h-3.5 text-[var(--st-warning)] shrink-0" />
                            Auto changes to Follow-up in {lead.timeRemainingLabel} ({lead.autoDueDateStr})
                          </span>
                        ) : (
                          <span suppressHydrationWarning className="flex items-center gap-1 font-medium text-[var(--st-ink-2)] tabular-nums">
                            <Clock className="w-3.5 h-3.5 text-[var(--st-ink-2)] shrink-0" />
                            Due: {dueDateStr}
                          </span>
                        )}

                        {cf.project_type && (
                          <span>
                            · Project: <strong className="text-[var(--st-ink)] font-semibold">{cf.project_type}</strong>
                          </span>
                        )}

                        {lead.source && (
                          <span>
                            · Source: <strong className="text-[var(--st-ink)] font-semibold">{lead.source}</strong>
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Action Buttons · Hairline icon + Underline primary action */}
                    <div className="flex items-center gap-4 shrink-0 w-full sm:w-auto justify-end">
                      <button
                        type="button"
                        onClick={() => {
                          if (lead.phone) triggerSmartCall(lead.id, lead.name, lead.phone);
                        }}
                        className="w-11 h-11 rounded-chip border border-[var(--st-line)] hover:border-[var(--st-walnut)] bg-[var(--st-field)] text-[var(--st-walnut)] flex items-center justify-center transition-colors cursor-pointer"
                        title="Smart Call Lead"
                        aria-label={`Call ${lead.name}`}
                      >
                        <PhoneForwarded className="w-4 h-4" strokeWidth={1.6} />
                      </button>

                      <Link
                        id={lead === activeList[0] ? "tour-first-call-btn" : undefined}
                        href={`/leads/${lead.id}`}
                        className="ub whitespace-nowrap"
                      >
                        Call &amp; update
                      </Link>
                    </div>

                  </div>
                );
              })
            )}
          </div>

        </div>

      </div>
    );
  }

  const maxCount = statusBreakdown[0]?.count ?? 1;

  const handleAccept = async (id: string) => {
    setLoadingId(id);
    await acceptLead(id);
    setPending(prev => prev.filter(l => l.id !== id));
    setLoadingId(null);
  };

  const handleReject = async (id: string) => {
    setLoadingId(id);
    await rejectLead(id);
    setPending(prev => prev.filter(l => l.id !== id));
    setLoadingId(null);
  };

  const handleAcceptAll = async () => {
    if (!confirm(`Accept all ${pending.length} pending leads? They will be added to your leads list.`)) return;
    setBulkLoading("accept");
    await acceptAllLeads(userId);
    setPending([]);
    setBulkLoading(null);
  };

  const handleRejectAll = async () => {
    if (!confirm(`Reject all ${pending.length} pending leads? Escalation alerts will be sent to the admin.`)) return;
    setBulkLoading("reject");
    await rejectAllLeads(userId);
    setPending([]);
    setBulkLoading(null);
  };

  function timeAgo(d: Date | string) {
    const ms = Date.now() - new Date(d).getTime();
    const mins = Math.floor(ms / 60000);
    const hours = Math.floor(mins / 60);
    const days = Math.floor(hours / 24);
    if (mins < 1) return "Just now";
    if (mins < 60) return `${mins} minutes ago`;
    if (hours < 24) return `${hours} hours ago`;
    return `${days}d ago`;
  }

  return (
    <div className="w-full max-w-full min-h-full bg-[var(--st-paper)] flex flex-col md:-m-6 overflow-y-auto overflow-x-hidden">
      <div className="p-4 md:px-6 md:py-5 flex flex-col sm:flex-row justify-between sm:items-center gap-3 bg-[var(--st-field)] border-b-[1.5px] border-[var(--st-line)]">
        <div>
          <h1 className="text-[22px] sm:text-[26px] font-bold text-[var(--st-ink)] tracking-[-0.01em] leading-tight">
            Admin dashboard
          </h1>
          <p className="text-[14.5px] text-[var(--st-ink-2)] mt-0.5">
            Pipeline overview, field site visits, and team activity
          </p>
        </div>
        <div className="flex items-center gap-5 flex-wrap sm:flex-nowrap">
          <Link href="/audit" className="ub sec whitespace-nowrap">
            Executive audit
          </Link>
          <button onClick={() => setShowDailyReport(true)} className="ub whitespace-nowrap">
            Daily report
          </button>

          {/* Quick Reports Download Menu */}
          <div className="relative">
            <button
              onClick={() => setShowReportDropdown(!showReportDropdown)}
              className="inline-flex items-center gap-1.5 px-3.5 h-10 rounded-smctl border-[1.5px] border-[var(--st-line-strong)] bg-[var(--st-field)] hover:border-[var(--st-walnut)] text-[var(--st-walnut)] text-[14.5px] font-semibold transition-colors cursor-pointer whitespace-nowrap"
              title="Download Detailed Weekly & Monthly Reports"
            >
              <Download className="w-3.5 h-3.5 shrink-0" /> 
              <span>Export</span>
              <ChevronDown className="w-3.5 h-3.5 opacity-80 shrink-0" />
            </button>

            {showReportDropdown && (
              <div className="absolute right-0 top-full mt-2 w-72 bg-white border border-gray-200 rounded-xl shadow-2xl z-50 p-2 text-xs animate-in fade-in zoom-in-95 duration-100">
                <div className="px-2.5 py-1.5 text-[11.5px] font-black text-gray-400 uppercase tracking-wider">
                  Detailed CRM Reports (Excel)
                </div>
                <button
                  onClick={async () => {
                    setDownloadingReport("weekly-xlsx");
                    try {
                      await downloadDetailedExcelReport("weekly");
                    } finally {
                      setDownloadingReport(null);
                      setShowReportDropdown(false);
                    }
                  }}
                  disabled={downloadingReport !== null}
                  className="w-full text-left px-3 py-2.5 hover:bg-indigo-50 hover:text-indigo-700 rounded-lg flex items-center justify-between font-bold text-gray-800 transition-colors cursor-pointer"
                >
                  <span className="flex items-center gap-2">
                    {downloadingReport === "weekly-xlsx" ? (
                      <Loader2 className="w-4 h-4 animate-spin text-indigo-600" />
                    ) : (
                      <FileSpreadsheet className="w-4 h-4 text-emerald-600" />
                    )}
                    Weekly Report (Detailed)
                  </span>
                  <span className="text-[11.5px] bg-emerald-100 text-emerald-800 px-1.5 py-0.5 rounded font-black">.xlsx</span>
                </button>

                <button
                  onClick={async () => {
                    setDownloadingReport("monthly-xlsx");
                    try {
                      await downloadDetailedExcelReport("monthly");
                    } finally {
                      setDownloadingReport(null);
                      setShowReportDropdown(false);
                    }
                  }}
                  disabled={downloadingReport !== null}
                  className="w-full text-left px-3 py-2.5 hover:bg-purple-50 hover:text-purple-700 rounded-lg flex items-center justify-between font-bold text-gray-800 transition-colors cursor-pointer"
                >
                  <span className="flex items-center gap-2">
                    {downloadingReport === "monthly-xlsx" ? (
                      <Loader2 className="w-4 h-4 animate-spin text-purple-600" />
                    ) : (
                      <FileSpreadsheet className="w-4 h-4 text-purple-600" />
                    )}
                    Monthly Report (Detailed)
                  </span>
                  <span className="text-[11.5px] bg-purple-100 text-purple-800 px-1.5 py-0.5 rounded font-black">.xlsx</span>
                </button>

                <div className="border-t border-gray-100 my-1.5" />
                <div className="px-2.5 py-1 text-[11.5px] font-black text-gray-400 uppercase tracking-wider">
                  CSV Formats
                </div>
                <button
                  onClick={async () => {
                    setDownloadingReport("weekly-csv");
                    try {
                      await downloadDetailedCsvReport("weekly");
                    } finally {
                      setDownloadingReport(null);
                      setShowReportDropdown(false);
                    }
                  }}
                  disabled={downloadingReport !== null}
                  className="w-full text-left px-3 py-1.5 hover:bg-gray-50 rounded-lg flex items-center justify-between font-medium text-gray-600 text-[12.5px] cursor-pointer"
                >
                  <span>Weekly Report (Detailed CSV)</span>
                  <span className="text-[11.5px] text-gray-400 font-mono">.csv</span>
                </button>
                <button
                  onClick={async () => {
                    setDownloadingReport("monthly-csv");
                    try {
                      await downloadDetailedCsvReport("monthly");
                    } finally {
                      setDownloadingReport(null);
                      setShowReportDropdown(false);
                    }
                  }}
                  disabled={downloadingReport !== null}
                  className="w-full text-left px-3 py-1.5 hover:bg-gray-50 rounded-lg flex items-center justify-between font-medium text-gray-600 text-[12.5px] cursor-pointer"
                >
                  <span>Monthly Report (Detailed CSV)</span>
                  <span className="text-[11.5px] text-gray-400 font-mono">.csv</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
      <div className="p-4 md:p-6 max-w-[1240px] w-full mx-auto grid grid-cols-1 md:grid-cols-3 gap-5 md:gap-6">
          
        {/* Active Team Tasks Overview */}
        <div className="st-card overflow-hidden col-span-1 md:col-span-3">
          <div className="p-4 sm:px-5 border-b border-[var(--st-line)] flex flex-col sm:flex-row sm:items-center justify-between gap-1.5">
            <div className="text-[16px] font-bold text-[var(--st-ink)] flex items-center">
              <CheckCircle className="w-4 h-4 mr-2 text-[var(--st-walnut)] shrink-0" strokeWidth={1.6} />
              <span>Team pipeline overview (active caller tasks)</span>
            </div>
            <div className="text-[13.5px] text-[var(--st-ink-2)]">
              Only showing active stages (Follow Up, Negotiation, etc.)
            </div>
          </div>
          <div className="p-0 max-h-[400px] overflow-y-auto overflow-x-hidden">
            {(() => {
              const activeTeamTasks = allLeads.filter(l => !['JUNK', 'LOST', 'NOT_INTERESTED', 'WON'].includes(l.status || 'NEW'));
              if (activeTeamTasks.length === 0) return <div className="p-8 text-center text-[var(--st-ink-2)] text-[15.5px] font-semibold">No active tasks in the pipeline.</div>;
              return (
                <div className="divide-y divide-[var(--st-line)]">
                  {activeTeamTasks.map((lead: any) => (
                    <div key={lead.id} className="p-3.5 px-4 sm:px-5 flex items-center justify-between hover:bg-[var(--st-paper)] transition-colors gap-3">
                      <div className="min-w-0 flex-1 pr-2">
                        <div className="font-bold text-[15.5px] text-[var(--st-ink)] truncate">{lead.name}</div>
                        <div className="text-[13.5px] text-[var(--st-ink-2)] mt-1 flex items-center gap-2 flex-wrap">
                          <span className="inline-block px-2 py-0.5 rounded-chip text-[var(--st-walnut)] bg-[var(--st-stone)] font-semibold border border-[var(--st-line)] text-[12.5px]">
                            {lead.status || 'Fresh'}
                          </span>
                          <span className="text-[var(--st-ink-2)] font-medium flex items-center text-[13.5px]">
                            <User className="w-3.5 h-3.5 mr-1 shrink-0" strokeWidth={1.6} />
                            {lead.assignedTo?.name || 'Unassigned'}
                          </span>
                        </div>
                      </div>
                      <Link 
                        href={`/leads/${lead.id}`}
                        className="ub whitespace-nowrap shrink-0"
                      >
                        Manage task
                      </Link>
                    </div>
                  ))}
                </div>
              );
            })()}
          </div>
        </div>

        {/* Site Visit Schedules */}
        <div className="st-card overflow-hidden col-span-1 md:col-span-3">
          <div className="p-4 sm:px-5 border-b border-[var(--st-line)] flex items-center justify-between">
            <div className="text-[16px] font-bold text-[var(--st-ink)] flex items-center">
              <MapPin className="w-4 h-4 mr-2 text-[var(--st-walnut)]" strokeWidth={1.6} />
              Site visit overview (field team tasks)
            </div>
            <Link href="/site-visits" className="ub sec text-[14.5px] min-h-[36px]">View all</Link>
          </div>
          <div className="p-4 space-y-4 max-h-[600px] overflow-y-auto bg-[var(--st-paper)] grid grid-cols-1 md:grid-cols-2 gap-4">
            {scheduledLeads && scheduledLeads.length > 0 ? (
              scheduledLeads.map((lead: any) => (
                <SiteVisitExecutiveCard key={lead.id} lead={lead} overviewMode={true} />
              ))
            ) : (
              <div className="text-center py-10 bg-[var(--st-field)] rounded-lgctl border border-dashed border-[var(--st-line-strong)] col-span-1 md:col-span-2">
                <p className="text-[var(--st-ink-2)] text-[14.5px]">No site visits scheduled</p>
              </div>
            )}
          </div>
        </div>

        {/* Team Activity & Performance */}
        <div className="st-card overflow-hidden col-span-1 md:col-span-3">
          <div className="p-4 sm:px-5 border-b border-[var(--st-line)] flex items-center justify-between">
            <div className="text-[16px] font-bold text-[var(--st-ink)]">Activity &amp; performance</div>
          </div>
          
          <div className="p-4 sm:px-5">
            {teamActivity.length > 0 ? (
              <div className="overflow-x-auto">
                <div className="flex text-[13.5px] font-semibold text-[var(--st-ink-2)] pb-3 border-b border-[var(--st-line)]">
                  <div className="flex-1">Team member</div>
                  <div className="w-20 text-center">Calls</div>
                  <div className="w-24 text-center">Duration</div>
                  <div className="w-28 text-center">Report</div>
                </div>
                <div className="divide-y divide-[var(--st-line)]">
                  {teamActivity.map(m => (
                    <div key={m.name} className="flex py-3 items-center text-[15.5px]">
                      <div className="flex-1 flex items-center gap-3">
                        <div className="w-8 h-8 rounded-full bg-[var(--st-stone)] text-[var(--st-walnut)] border border-[var(--st-line)] font-bold flex items-center justify-center text-[13.5px]">
                          {m.initials}
                        </div>
                        <span className="font-semibold text-[var(--st-ink)]">{m.name}</span>
                      </div>
                      <div className="w-20 text-center text-[var(--st-ink)] font-semibold tabular-nums">{m.calls}</div>
                      <div className="w-24 text-center text-[var(--st-ink-2)] tabular-nums">{m.duration}</div>
                      <div className="w-28 text-center">
                        <button
                          onClick={() => setSelectedUserReport(m.name)}
                          className="ub sec text-[14.5px] min-h-[36px]"
                        >
                          View report
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <div className="text-center text-[var(--st-ink-2)] py-4 text-[15.5px]">No activity recorded yet.</div>
            )}
          </div>
        </div>

      </div>

      {showDailyReport && <DailyReportModal onClose={() => setShowDailyReport(false)} />}
      
      {selectedUserReport && (
        <UserReportModal 
          userName={selectedUserReport} 
          onClose={() => setSelectedUserReport(null)} 
          allLeads={allLeads}
          teamActivity={teamActivity}
        />
      )}
    </div>
  );
}

// ─── Sub-component: Interactive All Leads Widget ──────────────────────────────

function HotLeadsWidget({ hotLeads }: { hotLeads: (Lead & { computedScore?: number })[] }) {
  return (
    <div className="bg-gradient-to-br from-red-50 to-orange-50 border border-orange-200 rounded-xl shadow-sm overflow-hidden flex flex-col">
      <div className="p-4 border-b border-orange-100 flex items-center justify-between bg-white/50 backdrop-blur-sm">
        <div className="flex items-center space-x-2">
          <TrendingUp className="w-4 h-4 text-orange-600" />
          <div className="text-[14.5px] font-bold text-gray-800">Hot Leads (AI Top Picks)</div>
        </div>
        <Link href="/leads" className="text-[12.5px] text-orange-600 font-bold hover:underline">View All &rarr;</Link>
      </div>
      <div className="divide-y divide-orange-100/50 overflow-y-auto flex-1">
        {hotLeads.length === 0 ? (
          <div className="p-6 text-center text-sm text-gray-400">No hot leads right now.</div>
        ) : (
          hotLeads.map(lead => (
            <div key={lead.id} className="px-4 py-3 flex items-center justify-between hover:bg-orange-100/50 transition-colors">
              <div className="min-w-0 flex-1 mr-2">
                <Link href={`/leads/${lead.id}`} className="text-[14.5px] font-semibold text-gray-900 hover:text-orange-700 cursor-pointer hover:underline truncate block">
                  {lead.name}
                </Link>
                <div className="text-[12.5px] text-gray-500 truncate">{lead.phone ?? "--"} &bull; {lead.status ?? "Fresh"}</div>
              </div>
              <div className="flex items-center space-x-2 shrink-0">
                <span className="text-[12.5px] font-bold text-orange-600 bg-orange-100 px-2 py-0.5 rounded-full">
                  🔥 Active
                </span>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

const DATE_OPTIONS = ["All Time", "Today", "Yesterday", "Last 7 days", "Last 30 days", "This Month"] as const;
type DateOption = typeof DATE_OPTIONS[number];
type SortOption = "default" | "count-high" | "count-low" | "a-z";

function AllLeadsWidget({ statusBreakdown, totalLeads, title = "All Leads", leads = [] }: { statusBreakdown: StatusStat[]; totalLeads: number; title?: string; leads?: Lead[] }) {
  const [dateFilter, setDateFilter] = useState<DateOption>("All Time");
  const [dateOpen, setDateOpen] = useState(false);
  const [sort, setSort] = useState<SortOption>("default");
  const [statusMode, setStatusMode] = useState<"stage" | "call">("stage");

  // Compute Pipeline Stage vs Call Status breakdown dynamically when leads are passed
  const activeBreakdown = React.useMemo(() => {
    if (leads.length === 0) return statusBreakdown;

    const breakdown: Record<string, number> = {};
    leads.forEach((l) => {
      const label = statusMode === "stage"
        ? getEffectivePipelineStage({ status: l.status, callStatus: l.callStatus, customFields: (l as any).customFields })
        : getEffectiveCallStatus({ callStatus: l.callStatus, status: l.status, customFields: (l as any).customFields });
      if (label) {
        breakdown[label] = (breakdown[label] || 0) + 1;
      }
    });

    return Object.keys(breakdown).map((label) => ({
      label,
      count: breakdown[label],
      percent: ((breakdown[label] / leads.length) * 100).toFixed(1) + "%"
    }));
  }, [statusMode, statusBreakdown, leads]);

  const sorted = [...activeBreakdown].sort((a, b) => {
    if (sort === "count-high") return b.count - a.count;
    if (sort === "count-low") return a.count - b.count;
    if (sort === "a-z") return a.label.localeCompare(b.label);
    return 0; // default order
  });

  const maxCount = sorted[0]?.count ?? 1;

  return (
    <div className="st-card overflow-hidden">
      {/* Header */}
      <div className="p-4 border-b border-[var(--st-line)] flex items-center justify-between">
        <div className="flex items-center">
          <TrendingUp className="w-4 h-4 text-[var(--st-walnut)] mr-2" strokeWidth={1.6} />
          <div>
            <div className="text-[15.5px] font-bold text-[var(--st-ink)]">{title}</div>
            <div className="text-[12.5px] text-[var(--st-ink-2)] tabular-nums">Total leads: {totalLeads}</div>
          </div>
        </div>

        {/* Creation Date Dropdown */}
        <div className="relative">
          <button
            onClick={() => setDateOpen(!dateOpen)}
            className="text-[13.5px] font-semibold text-[var(--st-ink)] flex items-center border-[1.5px] border-[var(--st-line-strong)] rounded-smctl px-3 py-1.5 hover:border-[var(--st-walnut)] transition-colors"
          >
            <Calendar className="w-3.5 h-3.5 mr-1.5 text-[var(--st-walnut)]" /> {dateFilter} <ChevronDown className={`w-3 h-3 ml-1 transition-transform ${dateOpen ? "rotate-180" : ""}`} />
          </button>
          {dateOpen && (
            <div className="absolute right-0 top-full mt-1 w-40 bg-[var(--st-field)] border-[1.5px] border-[var(--st-line)] rounded-card shadow-dialog z-20 overflow-hidden">
              {DATE_OPTIONS.map(opt => (
                <button
                  key={opt}
                  onClick={() => { setDateFilter(opt); setDateOpen(false); }}
                  className={`w-full text-left px-4 py-2 text-[13.5px] hover:bg-[var(--st-stone)] hover:text-[var(--st-walnut)] transition-colors flex items-center justify-between ${
                    dateFilter === opt ? "text-[var(--st-walnut)] font-bold bg-[var(--st-stone)]" : "text-[var(--st-ink)]"
                  }`}
                >
                  {opt}
                  {dateFilter === opt && <span className="text-[var(--st-walnut)]">✓</span>}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Pipeline Stage vs Call Status Mode Toggle · Hairline Tabs (Sheet J-01) */}
      <div className="px-4 pt-1 border-b border-[var(--st-line)] flex items-center justify-between bg-[var(--st-field)]">
        <div className="flex items-center gap-5 text-[14.5px]">
          <button
            type="button"
            onClick={() => setStatusMode("stage")}
            className={`py-2.5 border-b-2 -mb-[1px] transition-colors ${
              statusMode === "stage" ? "border-[var(--st-walnut)] text-[var(--st-walnut)] font-bold" : "border-transparent text-[var(--st-ink-2)] hover:text-[var(--st-ink)] font-medium"
            }`}
          >
            Pipeline stage
          </button>
          <button
            type="button"
            onClick={() => setStatusMode("call")}
            className={`py-2.5 border-b-2 -mb-[1px] transition-colors ${
              statusMode === "call" ? "border-[var(--st-walnut)] text-[var(--st-walnut)] font-bold" : "border-transparent text-[var(--st-ink-2)] hover:text-[var(--st-ink)] font-medium"
            }`}
          >
            Call status
          </button>
        </div>
        <span className="text-[12.5px] text-[var(--st-ink-2)] font-medium pb-1">
          {statusMode === "stage" ? "Deal milestone stage" : "Call reachability status"}
        </span>
      </div>

      {/* Sort Buttons */}
      <div className="px-4 py-2.5 border-b border-gray-100 flex space-x-1.5 text-[12.5px]">
        {([
          { key: "default", label: "Default order" },
          { key: "count-high", label: "High-Low" },
          { key: "count-low", label: "Low-High" },
          { key: "a-z", label: "A-Z" },
        ] as { key: SortOption; label: string }[]).map(s => (
          <button
            key={s.key}
            onClick={() => setSort(s.key)}
            className={`px-2.5 py-1 rounded font-bold transition-colors ${
              sort === s.key
                ? "bg-[#3D2616] text-white"
                : "text-gray-500 border border-gray-200 hover:bg-gray-50 hover:border-[#3D2616]"
            }`}
          >
            {s.label}
          </button>
        ))}
      </div>

      {/* Column Headers */}
      <div className="px-3 py-2 border-b border-gray-100 flex text-[12.5px] font-bold text-gray-500">
        <span className="flex-1">{statusMode === "stage" ? "PIPELINE STAGE" : "CALL STATUS"}</span>
        <span className="w-16 text-center">COUNT</span>
        <span className="w-16 text-center">SHARE</span>
      </div>

      {/* Rows */}
      <div className="overflow-y-auto max-h-72 divide-y divide-gray-50">
        {sorted.length === 0 ? (
          <div className="p-6 text-center text-gray-400 text-sm">No leads recorded.</div>
        ) : (
          sorted.map((s, i) => (
            <div 
              key={s.label} 
              className="flex items-center px-3 py-2.5 hover:bg-gray-50 cursor-pointer" 
              onClick={() => {
                const param = statusMode === "stage" ? "status" : "callStatus";
                window.location.href = `/leads?${param}=${encodeURIComponent(s.label)}`;
              }}
            >
              <div className={`w-2 h-2 rounded-full mr-2 flex-shrink-0 ${STATUS_BAR_COLORS[i % STATUS_BAR_COLORS.length]}`} />
              <span className="flex-1 text-[14.5px] text-gray-700 font-medium">{s.label}</span>
              <span className="w-16 text-center text-[14.5px] font-bold text-gray-800">{s.count}</span>
              <div className="w-16 flex items-center">
                <div
                  className={`h-2 rounded-full transition-all ${STATUS_BAR_COLORS[i % STATUS_BAR_COLORS.length]}`}
                  style={{ width: `${Math.round((s.count / maxCount) * 56)}px` }}
                />
              </div>
            </div>
          ))
        )}
      </div>

      {/* Footer: selected date label */}
      {dateFilter !== "All Time" && (
        <div className="px-4 py-2 border-t border-gray-100 text-[11.5px] text-gray-400 flex items-center">
          <span className="mr-1">📅</span> Showing: <span className="font-bold text-gray-600 ml-1">{dateFilter}</span>
          <button onClick={() => setDateFilter("All Time")} className="ml-auto text-[#3D2616] hover:underline">Clear</button>
        </div>
      )}
    </div>
  );
}

function UserReportModal({ userName, onClose, allLeads, teamActivity }: { userName: string, onClose: () => void, allLeads: Lead[], teamActivity: TeamMember[] }) {
  const [activeTab, setActiveTab] = useState<"overview" | "logs">("overview");
  const [logs, setLogs] = useState<any[]>([]);

  const userLeads = allLeads.filter(l => l.assignedTo?.name === userName);
  const userActivity = teamActivity.find(t => t.name === userName);
  
  const breakdown: Record<string, number> = {};
  userLeads.forEach(l => {
    const s = l.status || "NEW";
    breakdown[s] = (breakdown[s] || 0) + 1;
  });
  
  const statusBreakdown = Object.keys(breakdown).map(label => ({
    label,
    count: breakdown[label],
    percent: ((breakdown[label] / userLeads.length) * 100).toFixed(1) + "%"
  }));

  useEffect(() => {
    if (activeTab === "logs") {
      getUserActivityLogs(userName).then(setLogs);
    }
  }, [activeTab, userName]);

  const downloadCSV = () => {
    const headers = ["Status", "Count", "Percentage"];
    const rows = statusBreakdown.map(b => [b.label, b.count, b.percent]);
    const csvContent = [headers.join(","), ...rows.map(e => e.join(","))].join("\n");
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", `${userName.replace(/\s+/g, '_')}_Report.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="fixed inset-0 z-[100] bg-[#241A13]/45 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="st-dialog w-full max-w-2xl overflow-hidden relative flex flex-col max-h-[90vh]">
        <button onClick={onClose} aria-label="Close" className="absolute top-4 right-4 text-[var(--st-ink-2)] hover:text-[var(--st-walnut)] z-10 w-9 h-9 flex items-center justify-center rounded-smctl bg-[var(--st-field)] border border-[var(--st-line)] transition-colors">
          <X className="w-4 h-4" />
        </button>
        <div className="p-5 border-b border-[var(--st-line)] bg-[var(--st-field)] flex flex-col gap-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-[var(--st-stone)] border border-[var(--st-line)] text-[var(--st-walnut)] font-bold flex items-center justify-center text-[14.5px]">
                {userName.split(" ").map((p: string) => p[0]).join("").slice(0, 2).toUpperCase()}
              </div>
              <div>
                <h2 className="text-[18px] font-bold text-[var(--st-ink)]">{userName}&apos;s report</h2>
                <p className="text-[13.5px] text-[var(--st-ink-2)] flex items-center gap-2 mt-0.5 tabular-nums">
                  <span className="bg-[var(--st-stone)] text-[var(--st-walnut)] border border-[var(--st-line)] px-2 py-0.5 rounded-chip font-semibold text-[12.5px]">
                    {userActivity?.activeMinutes ?? 0}m active today
                  </span>
                  <span>{userActivity?.calls ?? 0} calls</span>
                </p>
              </div>
            </div>
            {activeTab === "overview" && (
              <div className="flex items-center gap-2 mr-10">
                <button onClick={downloadCSV} className="ub text-[14.5px] min-h-[38px]">
                  Download CSV
                </button>
              </div>
            )}
          </div>
          <div className="flex gap-5 border-b border-[var(--st-line)] px-1">
            <button 
              onClick={() => setActiveTab("overview")} 
              className={`px-2 py-2 text-[15.5px] border-b-2 -mb-[1px] transition-colors ${activeTab === "overview" ? "border-[var(--st-walnut)] text-[var(--st-walnut)] font-bold" : "border-transparent text-[var(--st-ink-2)] hover:text-[var(--st-ink)] font-medium"}`}
            >
              Overview
            </button>
            <button 
              onClick={() => setActiveTab("logs")} 
              className={`px-2 py-2 text-[15.5px] border-b-2 -mb-[1px] transition-colors ${activeTab === "logs" ? "border-[var(--st-walnut)] text-[var(--st-walnut)] font-bold" : "border-transparent text-[var(--st-ink-2)] hover:text-[var(--st-ink)] font-medium"}`}
            >
              Activity logs
            </button>
          </div>
        </div>
        <div className="p-6 bg-gray-50 overflow-y-auto flex-1">
          {activeTab === "overview" ? (
            <AllLeadsWidget statusBreakdown={statusBreakdown} totalLeads={userLeads.length} title={`${userName}'s Leads`} leads={userLeads} />
          ) : (
            <div className="space-y-4">
              {logs.length > 0 ? (
                logs.map(log => (
                  <div key={log.id} className="bg-white p-3 rounded-lg border border-gray-200 shadow-sm">
                    <div className="flex justify-between items-start mb-1">
                      <span className="font-bold text-[#3D2616] text-sm">{log.action}</span>
                      <span className="text-xs text-gray-400 flex items-center"><Clock className="w-3 h-3 mr-1" /> {new Date(log.createdAt).toLocaleString()}</span>
                    </div>
                    {log.details && <p className="text-sm text-gray-600">{log.details}</p>}
                  </div>
                ))
              ) : (
                <div className="text-center py-8 text-gray-500">No logs found.</div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
