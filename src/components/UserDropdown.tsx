"use client";

import { useState } from "react";
import { LogOut, Settings, Calendar } from "lucide-react";
import { logout } from "@/app/actions/authActions";
import Link from "next/link";
import ManageLeavesModal from "./ManageLeavesModal";

export default function UserDropdown({ initials, name, email, isAdmin = false }: { initials: string, name: string, email: string, isAdmin?: boolean }) {
  const [isOpen, setIsOpen] = useState(false);
  const [showLeavesModal, setShowLeavesModal] = useState(false);

  const handleLogout = async () => {
    try {
      localStorage.removeItem("stelar_active_session_email");
    } catch (e) {}
    await logout();
    window.location.href = "/login";
  };

  return (
    <>
      <div className="relative">
        <button 
          onClick={() => setIsOpen(!isOpen)}
          className="w-9 h-9 rounded-full bg-[var(--st-stone)] text-[var(--st-walnut)] border border-[#F8F7F4]/30 flex items-center justify-center text-[14.5px] font-bold cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--st-paper)]"
          title={name}
        >
          {initials}
        </button>

        {isOpen && (
          <>
            <div className="fixed inset-0 z-40" onClick={() => setIsOpen(false)} />
            <div className="absolute right-0 mt-2 w-60 bg-[var(--st-field)] text-[var(--st-ink)] rounded-card shadow-dialog border-[1.5px] border-[var(--st-line)] z-50 overflow-hidden">
              <div className="px-4 py-3 border-b border-[var(--st-line)] bg-[var(--st-paper)]">
                <p className="text-[15.5px] font-bold text-[var(--st-ink)] truncate">{name}</p>
                <p className="text-[13.5px] text-[var(--st-ink-2)] truncate">{email}</p>
              </div>
              <div className="p-1.5 space-y-0.5">
                {isAdmin && (
                  <button
                    onClick={() => { setIsOpen(false); setShowLeavesModal(true); }}
                    className="w-full flex items-center px-3 py-2 text-[14.5px] text-[var(--st-ink)] hover:bg-[var(--st-stone)] rounded-smctl transition-colors font-medium"
                  >
                    <Calendar className="w-4 h-4 mr-2.5 text-[var(--st-walnut)]" /> Manage team leaves
                  </button>
                )}
                {isAdmin && (
                  <Link
                    href="/settings"
                    className="w-full flex items-center px-3 py-2 text-[14.5px] text-[var(--st-ink)] hover:bg-[var(--st-stone)] rounded-smctl transition-colors font-medium"
                    onClick={() => setIsOpen(false)}
                  >
                    <Settings className="w-4 h-4 mr-2.5 text-[var(--st-ink-2)]" /> Settings
                  </Link>
                )}
                <button
                  onClick={handleLogout}
                  className="w-full flex items-center px-3 py-2 text-[14.5px] text-[var(--st-danger)] hover:bg-[var(--st-danger-bg)] rounded-smctl transition-colors font-semibold"
                >
                  <LogOut className="w-4 h-4 mr-2.5" /> Sign out
                </button>
              </div>
            </div>
          </>
        )}
      </div>
      
      {showLeavesModal && <ManageLeavesModal onClose={() => setShowLeavesModal(false)} />}
    </>
  );
}
