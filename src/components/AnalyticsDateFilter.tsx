"use client";

import { useState, useRef, useEffect } from "react";
import { useRouter } from "next/navigation";
import { Calendar, ChevronDown, Check } from "lucide-react";

export type AnalyticsPeriod = "today" | "week" | "month" | "last_month" | "all" | "custom";

const PERIOD_OPTIONS: Array<{ value: AnalyticsPeriod; label: string }> = [
  { value: "today", label: "Today" },
  { value: "week", label: "This Week" },
  { value: "month", label: "This Month" },
  { value: "last_month", label: "Last Month" },
  { value: "all", label: "All Time" },
  { value: "custom", label: "Custom Range" },
];

export default function AnalyticsDateFilter({
  currentPeriod,
  customStart = "",
  customEnd = "",
  rangeLabel,
}: {
  currentPeriod: AnalyticsPeriod;
  customStart?: string;
  customEnd?: string;
  rangeLabel: string;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [start, setStart] = useState(customStart);
  const [end, setEnd] = useState(customEnd);
  const wrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setStart(customStart);
    setEnd(customEnd);
  }, [customStart, customEnd]);

  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", onOutside);
    return () => document.removeEventListener("mousedown", onOutside);
  }, []);

  const currentLabel =
    currentPeriod === "custom" && customStart && customEnd
      ? `${customStart} to ${customEnd}`
      : PERIOD_OPTIONS.find((p) => p.value === currentPeriod)?.label || "This Month";

  const selectPeriod = (val: AnalyticsPeriod) => {
    if (val === "custom") return;
    setOpen(false);
    router.push(`/analytics?period=${val}`);
  };

  const applyCustom = (e: React.FormEvent) => {
    e.preventDefault();
    if (!start || !end) return;
    setOpen(false);
    router.push(`/analytics?period=custom&start=${encodeURIComponent(start)}&end=${encodeURIComponent(end)}`);
  };

  return (
    <div className="relative" ref={wrapRef}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex items-center px-3.5 h-10 border-[1.5px] border-[var(--st-line-strong)] rounded-smctl bg-[var(--st-field)] text-[14.5px] font-semibold text-[var(--st-ink)] hover:border-[var(--st-walnut)] hover:text-[var(--st-walnut)] transition-colors cursor-pointer"
        title={rangeLabel}
      >
        <Calendar className="w-4 h-4 mr-2 text-[var(--st-walnut)]" strokeWidth={1.6} />
        <span>{currentLabel}</span>
        <ChevronDown className="w-4 h-4 ml-2 text-[var(--st-ink-2)]" />
      </button>

      {open && (
        <div className="absolute right-0 mt-2 w-64 bg-[var(--st-field)] border-[1.5px] border-[var(--st-line)] rounded-card shadow-dialog z-50 overflow-hidden">
          <div className="py-1 divide-y divide-[var(--st-line)]">
            <div className="py-1">
              {PERIOD_OPTIONS.filter((o) => o.value !== "custom").map((opt) => {
                const active = currentPeriod === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => selectPeriod(opt.value)}
                    className={`w-full px-4 py-2 text-left text-[14.5px] flex items-center justify-between transition-colors cursor-pointer ${
                      active
                        ? "bg-[var(--st-stone)] text-[var(--st-walnut)] font-bold"
                        : "text-[var(--st-ink)] hover:bg-[var(--st-paper)]"
                    }`}
                  >
                    <span>{opt.label}</span>
                    {active && <Check className="w-4 h-4 text-[var(--st-walnut)]" />}
                  </button>
                );
              })}
            </div>

            <form onSubmit={applyCustom} className="p-3.5 bg-[var(--st-paper)] space-y-2.5">
              <div className="text-[12.5px] font-semibold text-[var(--st-ink-2)]">
                Custom date range
              </div>
              <div className="space-y-2">
                <input
                  type="date"
                  value={start}
                  onChange={(e) => setStart(e.target.value)}
                  className="w-full h-10 px-2.5 text-[14.5px] bg-[var(--st-field)] border-[1.5px] border-[var(--st-line-strong)] rounded-smctl focus:outline-none focus:border-[var(--st-walnut)]"
                  required
                />
                <input
                  type="date"
                  value={end}
                  onChange={(e) => setEnd(e.target.value)}
                  className="w-full h-10 px-2.5 text-[14.5px] bg-[var(--st-field)] border-[1.5px] border-[var(--st-line-strong)] rounded-smctl focus:outline-none focus:border-[var(--st-walnut)]"
                  required
                />
              </div>
              <button
                type="submit"
                disabled={!start || !end}
                className="ub text-[14.5px] min-h-[36px] w-full justify-center"
              >
                Apply range
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
