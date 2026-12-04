import prisma from "@/lib/prisma";
import { Clock } from "lucide-react";
import { getCurrentUser } from "@/app/actions/authActions";
import { redirect } from "next/navigation";
import { getHiddenLeadIdsForOrg } from "@/lib/metaFormFilter";
import AnalyticsDateFilter, { AnalyticsPeriod } from "@/components/AnalyticsDateFilter";

export const dynamic = "force-dynamic";
export const revalidate = 0;

function formatDuration(seconds: number): string {
  const safe = Math.max(0, Math.round(seconds));
  const h = Math.floor(safe / 3600);
  const m = Math.floor((safe % 3600) / 60);
  const s = safe % 60;
  if (h > 0) return `${h}h ${m}m ${s}s`;
  return `${m}m ${s}s`;
}

function getIstDateBounds(
  period: AnalyticsPeriod,
  customStart?: string,
  customEnd?: string
): {
  startDate?: Date;
  endDate?: Date;
  label: string;
} {
  const now = new Date();
  const todayIst = now.toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" }); // YYYY-MM-DD
  const [y, m, d] = todayIst.split("-").map(Number);

  const fmtDisplay = (dateObj: Date) =>
    dateObj.toLocaleDateString("en-IN", {
      day: "numeric",
      month: "short",
      year: "numeric",
      timeZone: "Asia/Kolkata",
    });

  if (period === "all") {
    return { label: "All Time (All recorded calls)" };
  }

  if (period === "custom" && customStart && customEnd) {
    const s = new Date(`${customStart}T00:00:00+05:30`);
    const e = new Date(`${customEnd}T23:59:59.999+05:30`);
    if (!isNaN(s.getTime()) && !isNaN(e.getTime())) {
      const [minDate, maxDate] = s <= e ? [s, e] : [e, s];
      return {
        startDate: minDate,
        endDate: maxDate,
        label: `${fmtDisplay(minDate)} - ${fmtDisplay(maxDate)}`,
      };
    }
  }

  const endOfToday = new Date(`${todayIst}T23:59:59.999+05:30`);

  if (period === "today") {
    const startOfToday = new Date(`${todayIst}T00:00:00+05:30`);
    return {
      startDate: startOfToday,
      endDate: endOfToday,
      label: `Today (${fmtDisplay(startOfToday)})`,
    };
  }

  if (period === "week") {
    const noonToday = new Date(`${todayIst}T12:00:00+05:30`);
    const dayOfWeek = noonToday.getUTCDay(); // 0=Sun..6=Sat (aligned with IST noon)
    const diffToMonday = (dayOfWeek + 6) % 7;
    const mondayDate = new Date(noonToday.getTime() - diffToMonday * 86400000);
    const mondayStr = mondayDate.toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
    const startOfWeek = new Date(`${mondayStr}T00:00:00+05:30`);
    return {
      startDate: startOfWeek,
      endDate: endOfToday,
      label: `This Week (${fmtDisplay(startOfWeek)} - ${fmtDisplay(endOfToday)})`,
    };
  }

  if (period === "last_month") {
    const prevMonthYear = m === 1 ? y - 1 : y;
    const prevMonth = m === 1 ? 12 : m - 1;
    const lastDayNum = new Date(Date.UTC(prevMonthYear, prevMonth, 0)).getUTCDate();
    const mm = String(prevMonth).padStart(2, "0");
    const ddEnd = String(lastDayNum).padStart(2, "0");
    const startOfLastMonth = new Date(`${prevMonthYear}-${mm}-01T00:00:00+05:30`);
    const endOfLastMonth = new Date(`${prevMonthYear}-${mm}-${ddEnd}T23:59:59.999+05:30`);
    return {
      startDate: startOfLastMonth,
      endDate: endOfLastMonth,
      label: `Last Month (${fmtDisplay(startOfLastMonth)} - ${fmtDisplay(endOfLastMonth)})`,
    };
  }

  // Default: "month" (This Month)
  const mm = String(m).padStart(2, "0");
  const startOfMonth = new Date(`${y}-${mm}-01T00:00:00+05:30`);
  return {
    startDate: startOfMonth,
    endDate: endOfToday,
    label: `This Month (${fmtDisplay(startOfMonth)} - ${fmtDisplay(endOfToday)})`,
  };
}

export default async function AnalyticsPage({
  searchParams,
}: {
  searchParams: { [key: string]: string | string[] | undefined };
}) {
  const user = await getCurrentUser();
  if (!user || (user.role !== "ADMIN" && user.role !== "ROOT")) {
    redirect("/dashboard");
  }

  const rawPeriod = typeof searchParams?.period === "string" ? searchParams.period : "month";
  const validPeriods: AnalyticsPeriod[] = ["today", "week", "month", "last_month", "all", "custom"];
  const period: AnalyticsPeriod = validPeriods.includes(rawPeriod as AnalyticsPeriod)
    ? (rawPeriod as AnalyticsPeriod)
    : "month";

  const customStart = typeof searchParams?.start === "string" ? searchParams.start : "";
  const customEnd = typeof searchParams?.end === "string" ? searchParams.end : "";

  const { startDate, endDate, label: rangeLabel } = getIstDateBounds(period, customStart, customEnd);
  const hiddenLeadIds = await getHiddenLeadIdsForOrg(user.organizationId);

  const dateFilter = startDate && endDate ? { gte: startDate, lte: endDate } : undefined;
  const hiddenLeadFilter = hiddenLeadIds.length > 0 ? { notIn: hiddenLeadIds } : undefined;

  const users = await prisma.user.findMany({
    where: { organizationId: user.organizationId },
    include: {
      calls: {
        where: {
          ...(dateFilter ? { createdAt: dateFilter } : {}),
          ...(hiddenLeadFilter ? { leadId: hiddenLeadFilter } : {}),
        },
        select: {
          id: true,
          duration: true,
          recordingUrl: true,
        },
      },
      assignedLeads: {
        where: {
          assignedStatus: { not: "HIDDEN_FORM" },
          ...(hiddenLeadIds.length > 0 ? { id: { notIn: hiddenLeadIds } } : {}),
          ...(dateFilter
            ? {
                OR: [
                  { assignedAt: dateFilter },
                  { AND: [{ assignedAt: null }, { createdAt: dateFilter }] },
                ],
              }
            : {}),
        },
        select: { id: true },
      },
    },
  });

  // Calculate accurate per-agent & organization-wide stats
  const teamStats = users
    .map((u) => {
      const totalCalls = u.calls.length;
      const connectedCalls = u.calls.filter((c) => c.duration > 0 || Boolean(c.recordingUrl)).length;
      const totalDuration = u.calls.reduce((sum, call) => sum + Math.max(0, call.duration || 0), 0);
      const avgDurationSecs = totalCalls > 0 ? Math.round(totalDuration / totalCalls) : 0;

      return {
        id: u.id,
        name: u.name,
        role: u.role,
        totalCalls,
        connectedCalls,
        totalDuration,
        totalDurationFormatted: formatDuration(totalDuration),
        avgDurationFormatted: formatDuration(avgDurationSecs),
        leadsAssigned: u.assignedLeads.length,
      };
    })
    .sort((a, b) => b.totalCalls - a.totalCalls || b.totalDuration - a.totalDuration);

  const orgTotalCalls = teamStats.reduce((sum, u) => sum + u.totalCalls, 0);
  const orgConnectedCalls = teamStats.reduce((sum, u) => sum + u.connectedCalls, 0);
  const orgTotalDuration = teamStats.reduce((sum, u) => sum + u.totalDuration, 0);
  const orgLeadsAssigned = teamStats.reduce((sum, u) => sum + u.leadsAssigned, 0);
  const orgAvgDurationSecs = orgTotalCalls > 0 ? Math.round(orgTotalDuration / orgTotalCalls) : 0;
  const connectRate = orgTotalCalls > 0 ? Math.round((orgConnectedCalls / orgTotalCalls) * 100) : 0;

  return (
    <div className="h-full flex flex-col max-w-[1240px] mx-auto px-4 sm:px-0 space-y-6">
      <div className="flex flex-wrap justify-between items-center gap-3 pb-4 border-b border-[var(--st-line)]">
        <div>
          <h1 className="text-[26px] sm:text-[30px] leading-[1.15] font-bold text-[var(--st-ink)] tracking-[-0.01em]">
            Team call report
          </h1>
          <p className="text-[15.5px] text-[var(--st-ink-2)] mt-1">
            Detailed analytics and performance tracking ·{" "}
            <span className="font-semibold text-[var(--st-ink)]">{rangeLabel}</span>
          </p>
        </div>
        <div className="flex items-center space-x-3">
          <AnalyticsDateFilter
            currentPeriod={period}
            customStart={customStart}
            customEnd={customEnd}
            rangeLabel={rangeLabel}
          />
        </div>
      </div>

      {/* Top Stat Cards · Figure Cards (Sheet K-01) */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="bg-[var(--st-field)] rounded-lgctl border-[1.5px] border-[var(--st-line)] p-5">
          <div className="text-[14.5px] font-semibold text-[var(--st-ink-2)]">Total calls made</div>
          <div className="mt-2 text-[32px] leading-none font-bold text-[var(--st-ink)] tabular-nums">{orgTotalCalls}</div>
          <div className="mt-2 text-[13.5px] text-[var(--st-ink-2)] tabular-nums">
            Talk time: {formatDuration(orgTotalDuration)}
          </div>
        </div>
        <div className="bg-[var(--st-walnut)] text-[var(--st-paper)] rounded-lgctl border-[1.5px] border-[var(--st-walnut-press)] p-5 st-dark">
          <div className="text-[14.5px] font-semibold text-[var(--st-stone-2)]">Avg duration</div>
          <div className="mt-2 text-[32px] leading-none font-bold text-[var(--st-paper)] tabular-nums">
            {formatDuration(orgAvgDurationSecs)}
          </div>
          <div className="mt-2 text-[13.5px] text-[var(--st-stone-2)] tabular-nums">Average across {orgTotalCalls} calls</div>
        </div>
        <div className="bg-[var(--st-field)] rounded-lgctl border-[1.5px] border-[var(--st-line)] p-5">
          <div className="text-[14.5px] font-semibold text-[var(--st-ink-2)]">Total connected</div>
          <div className="mt-2 text-[32px] leading-none font-bold text-[var(--st-success)] tabular-nums">{orgConnectedCalls}</div>
          <div className="mt-2 text-[13.5px] text-[var(--st-ink-2)] tabular-nums">{connectRate}% connect rate</div>
        </div>
        <div className="bg-[var(--st-field)] rounded-lgctl border-[1.5px] border-[var(--st-line)] p-5">
          <div className="text-[14.5px] font-semibold text-[var(--st-ink-2)]">Total leads assigned</div>
          <div className="mt-2 text-[32px] leading-none font-bold text-[var(--st-walnut)] tabular-nums">{orgLeadsAssigned}</div>
          <div className="mt-2 text-[13.5px] text-[var(--st-ink-2)]">
            {period === "all" ? "All assigned leads" : "Assigned in selected range"}
          </div>
        </div>
      </div>

      {/* Leaderboard Table */}
      <div className="st-card overflow-hidden">
        <div className="px-4 md:px-6 py-4 border-b border-[var(--st-line)] bg-[var(--st-field)] flex items-center justify-between">
          <h2 className="text-[17px] font-bold text-[var(--st-ink)]">Agent performance leaderboard</h2>
          <span className="text-[13.5px] font-medium text-[var(--st-ink-2)]">{rangeLabel}</span>
        </div>
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-[var(--st-line)]">
            <thead className="bg-[var(--st-stone)]">
              <tr>
                <th className="px-4 md:px-6 py-3.5 text-left text-[13.5px] font-semibold text-[var(--st-ink-2)]">Caller</th>
                <th className="px-4 md:px-6 py-3.5 text-left text-[13.5px] font-semibold text-[var(--st-ink-2)]">Assigned leads</th>
                <th className="px-4 md:px-6 py-3.5 text-left text-[13.5px] font-semibold text-[var(--st-ink-2)]">Total calls</th>
                <th className="px-4 md:px-6 py-3.5 text-left text-[13.5px] font-semibold text-[var(--st-ink-2)]">Connected</th>
                <th className="px-4 md:px-6 py-3.5 text-left text-[13.5px] font-semibold text-[var(--st-ink-2)]">Avg duration</th>
                <th className="px-4 md:px-6 py-3.5 text-left text-[13.5px] font-semibold text-[var(--st-ink-2)]">Total talk time</th>
              </tr>
            </thead>
            <tbody className="bg-[var(--st-field)] divide-y divide-[var(--st-line)]">
              {teamStats.map((agent, i) => (
                <tr key={agent.id} className="hover:bg-[var(--st-paper)] transition-colors">
                  <td className="px-4 md:px-6 py-4 whitespace-nowrap">
                    <div className="flex items-center">
                      <div className="h-8 w-8 rounded-full bg-[var(--st-stone)] border border-[var(--st-line)] flex items-center justify-center text-[var(--st-walnut)] font-bold mr-3 text-[13.5px] tabular-nums">
                        {i + 1}
                      </div>
                      <div>
                        <div className="text-[15.5px] font-semibold text-[var(--st-ink)]">{agent.name}</div>
                        <div className="text-[12.5px] text-[var(--st-ink-2)]">{agent.role}</div>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 md:px-6 py-4 whitespace-nowrap text-[15.5px] text-[var(--st-ink-2)] tabular-nums">
                    {agent.leadsAssigned}
                  </td>
                  <td className="px-4 md:px-6 py-4 whitespace-nowrap text-[15.5px] text-[var(--st-ink)] font-semibold tabular-nums">
                    {agent.totalCalls}
                  </td>
                  <td className="px-4 md:px-6 py-4 whitespace-nowrap text-[15.5px] font-semibold text-[var(--st-success)] tabular-nums">
                    {agent.connectedCalls}
                  </td>
                  <td className="px-4 md:px-6 py-4 whitespace-nowrap text-[14.5px] text-[var(--st-ink)] tabular-nums">
                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-chip text-[13.5px] font-semibold bg-[var(--st-info-bg)] text-[var(--st-info)]">
                      <Clock className="w-3 h-3 mr-1" /> {agent.avgDurationFormatted}
                    </span>
                  </td>
                  <td className="px-4 md:px-6 py-4 whitespace-nowrap text-[15.5px] text-[var(--st-ink-2)] tabular-nums">
                    {agent.totalDurationFormatted}
                  </td>
                </tr>
              ))}
              {teamStats.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-4 md:px-6 py-12 text-center text-[var(--st-ink-2)]">No agent data available</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
