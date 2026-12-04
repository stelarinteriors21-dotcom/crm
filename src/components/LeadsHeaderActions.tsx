"use client";

import React from "react";
import { LayoutGrid, List, Layers } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";

export default function LeadsHeaderActions({
  isAdmin = false,
  includeHiddenForms = false,
}: {
  isAdmin?: boolean;
  includeHiddenForms?: boolean;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const isKanban = searchParams.get('view') === 'kanban';

  return (
    <div className="px-3 sm:px-4 md:px-6 pt-3 border-b border-[var(--st-line)] bg-[var(--st-field)] flex items-center justify-between shrink-0 relative z-30 w-full max-w-full gap-2">
      <div className="flex items-center gap-2.5 min-w-0 pb-2.5">
        <h1 className="text-[18px] sm:text-[20px] font-bold text-[var(--st-ink)] tracking-[-0.01em] truncate">
          {includeHiddenForms ? "All leads (incl. hidden forms)" : "All leads"}
        </h1>
      </div>

      <div className="flex items-center gap-4 shrink-0">
        {isAdmin && (
          <Link
            href="/settings#meta-forms"
            className="hidden sm:inline-flex items-center px-3 h-9 text-[13.5px] font-semibold text-[var(--st-ink)] bg-[var(--st-paper)] border border-[var(--st-line-strong)] hover:border-[var(--st-walnut)] hover:text-[var(--st-walnut)] rounded-smctl transition-colors mb-2"
            title="Choose which Meta Lead Forms are shown in Leads"
          >
            <Layers className="w-3.5 h-3.5 mr-1.5 text-[var(--st-walnut)]" />
            Meta forms
          </Link>
        )}

        <div className="flex items-center gap-4 shrink-0">
          <button 
            onClick={() => {
              const url = new URL(window.location.href);
              url.searchParams.delete('view');
              router.push(url.pathname + url.search);
            }}
            className={`flex items-center px-1 pb-2.5 text-[14.5px] border-b-2 -mb-[1px] transition-colors ${!isKanban ? 'border-[var(--st-walnut)] text-[var(--st-walnut)] font-bold' : 'border-transparent text-[var(--st-ink-2)] hover:text-[var(--st-ink)] font-medium'}`}
          >
            <List className="w-3.5 h-3.5 mr-1.5" /> Table
          </button>
          <button 
            onClick={() => {
              const url = new URL(window.location.href);
              url.searchParams.set('view', 'kanban');
              router.push(url.pathname + url.search);
            }}
            className={`flex items-center px-1 pb-2.5 text-[14.5px] border-b-2 -mb-[1px] transition-colors ${isKanban ? 'border-[var(--st-walnut)] text-[var(--st-walnut)] font-bold' : 'border-transparent text-[var(--st-ink-2)] hover:text-[var(--st-ink)] font-medium'}`}
          >
            <LayoutGrid className="w-3.5 h-3.5 mr-1.5" /> Board
          </button>
        </div>
      </div>
    </div>
  );
}
