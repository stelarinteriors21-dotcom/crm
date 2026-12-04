"use client";

import React, { useState, useRef, useEffect } from "react";
import Link from "next/link";
import { Plus, ChevronDown, UserPlus, UploadCloud, Sparkles } from "lucide-react";

interface AddLeadButtonProps {
  isAdmin?: boolean;
}

export default function AddLeadButton({ isAdmin = false }: AddLeadButtonProps) {
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // For callers: clean underline action on walnut top bar
  if (!isAdmin) {
    return (
      <Link 
        href="/add/single" 
        className="ub on-dark text-[15.5px] px-2 cursor-pointer"
        title="Add New Lead"
      >
        <span className="sm:hidden">+ Add</span>
        <span className="hidden sm:inline">+ Add lead</span>
      </Link>
    );
  }

  // For admins: underline action on walnut top bar with dropdown containing Single Lead & Bulk Upload
  return (
    <div className="relative" ref={dropdownRef}>
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className="ub on-dark text-[15.5px] px-2 gap-1 cursor-pointer select-none"
        title="Add Leads (Single or Bulk)"
        aria-expanded={isOpen}
      >
        <span className="sm:hidden">+ Add</span>
        <span className="hidden sm:inline">Add lead</span>
        <ChevronDown 
          className={`w-3.5 h-3.5 transition-transform duration-150 hidden sm:inline ${
            isOpen ? "rotate-180" : ""
          }`} 
        />
      </button>

      {isOpen && (
        <div className="absolute right-0 top-full mt-2 w-72 bg-[var(--st-field)] text-[var(--st-ink)] border-[1.5px] border-[var(--st-line)] rounded-card shadow-dialog z-[150] p-2 animate-in fade-in zoom-in-95 duration-150">
          <div className="px-3 py-1.5 text-[12.5px] font-semibold text-[var(--st-ink-2)] border-b border-[var(--st-line)] mb-1">
            Create &amp; ingest leads
          </div>

          <Link
            href="/add/single"
            onClick={() => setIsOpen(false)}
            className="flex items-start gap-3 p-3 rounded-lgctl hover:bg-[var(--st-stone)] transition-colors group"
          >
            <div className="w-9 h-9 rounded-smctl bg-[var(--st-stone)] text-[var(--st-walnut)] border border-[var(--st-line)] flex items-center justify-center shrink-0 mt-0.5 group-hover:bg-[var(--st-walnut)] group-hover:text-[var(--st-paper)] transition-colors">
              <UserPlus className="w-4 h-4" />
            </div>
            <div className="flex-1 min-w-0">
              <div className="text-[14.5px] font-bold text-[var(--st-ink)] flex items-center justify-between">
                <span>Single lead</span>
                <span className="text-[12.5px] font-medium text-[var(--st-ink-2)]">Manual</span>
              </div>
              <p className="text-[13.5px] text-[var(--st-ink-2)] mt-0.5 leading-snug">
                Add an individual lead with details &amp; stage
              </p>
            </div>
          </Link>

          <Link
            href="/add/bulk"
            onClick={() => setIsOpen(false)}
            className="flex items-start gap-3 p-3 rounded-lgctl hover:bg-[var(--st-stone)] transition-colors group mt-1"
          >
            <div className="w-9 h-9 rounded-smctl bg-[var(--st-success-bg)] text-[var(--st-success)] border border-[var(--st-success)]/20 flex items-center justify-center shrink-0 mt-0.5 group-hover:bg-[var(--st-success)] group-hover:text-white transition-colors">
              <UploadCloud className="w-4 h-4" />
            </div>
            <div className="flex-1 min-w-0">
              <div className="text-[14.5px] font-bold text-[var(--st-ink)] flex items-center justify-between">
                <span className="flex items-center gap-1.5">
                  Bulk upload
                </span>
                <span className="text-[11.5px] font-semibold bg-[var(--st-stone)] text-[var(--st-ink)] border border-[var(--st-line)] px-1.5 py-0.5 rounded-chip">
                  Excel / PDF
                </span>
              </div>
              <p className="text-[13.5px] text-[var(--st-ink-2)] mt-0.5 leading-snug">
                Import contacts from Excel, CSV, or PDF
              </p>
            </div>
          </Link>
        </div>
      )}
    </div>
  );
}
