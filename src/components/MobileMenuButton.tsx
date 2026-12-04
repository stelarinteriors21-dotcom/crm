"use client";

import { Menu } from "lucide-react";

export default function MobileMenuButton() {
  const handleClick = () => {
    if (typeof window !== "undefined") {
      window.dispatchEvent(new CustomEvent("crm_open_mobile_menu"));
    }
  };

  return (
    <button
      type="button"
      onClick={handleClick}
      className="md:hidden p-1.5 -ml-1 mr-1.5 text-[var(--st-paper)]/90 hover:text-[var(--st-paper)] hover:bg-[#52341F] rounded-smctl transition-colors focus:outline-none cursor-pointer"
      aria-label="Open Navigation Menu"
      title="Navigation Menu"
    >
      <Menu className="w-5 h-5" />
    </button>
  );
}
