"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { 
  Users, LayoutDashboard, PhoneCall, MapPin, 
  Briefcase, BarChart3, Settings, 
  Search, ChevronLeft, ChevronRight, 
  PanelLeftClose, PanelLeftOpen, Sparkles, UploadCloud, MessageCircle
} from "lucide-react";

interface SidebarProps {
  isAdmin?: boolean;
  userRole?: string;
  orgName?: string;
}

interface NavGroup {
  title: string;
  items: {
    label: string;
    href: string;
    icon: React.ElementType;
    adminOnly?: boolean;
    callerOnly?: boolean;
    visitorOnly?: boolean;
    hideForVisitor?: boolean;
    badge?: string;
  }[];
}

const NAV_GROUPS: NavGroup[] = [
  {
    title: "Workspace",
    items: [
      { label: "Leads", href: "/leads", icon: Users, hideForVisitor: true },
      { label: "Daily Workdesk", href: "/dashboard", icon: LayoutDashboard },
      { label: "WhatsApp", href: "/whatsapp", icon: MessageCircle, badge: "Live" },
      { label: "Site Visits", href: "/site-visits", icon: MapPin, adminOnly: true },
      { label: "Site Visits", href: "/site-visits", icon: MapPin, visitorOnly: true },
      { label: "Calls", href: "/calls", icon: PhoneCall, callerOnly: true },
    ],
  },
  {
    title: "Operations",
    items: [
      { label: "Team", href: "/team", icon: Briefcase, adminOnly: true },
      { label: "Analytics", href: "/analytics", icon: BarChart3, adminOnly: true },
    ],
  },
  {
    title: "Config",
    items: [
      { label: "Settings", href: "/settings", icon: Settings, adminOnly: true },
    ],
  },
];

export default function Sidebar({ isAdmin = false, userRole = "", orgName = "Stelar CRM" }: SidebarProps) {
  const [isCollapsed, setIsCollapsed] = useState<boolean>(false);
  const [mounted, setMounted] = useState<boolean>(false);
  const [waUnreadCount, setWaUnreadCount] = useState<number>(0);
  const pathname = usePathname();

  // Load persistence from localStorage and listen to WhatsApp unread updates
  useEffect(() => {
    setMounted(true);
    try {
      const saved = localStorage.getItem("crm_sidebar_collapsed");
      if (saved !== null) {
        setIsCollapsed(saved === "true");
      }
    } catch (e) {
      // Ignore localStorage errors
    }

    const handleUnreadUpdate = (e: any) => {
      if (typeof e.detail?.count === "number") {
        setWaUnreadCount(e.detail.count);
      }
    };
    window.addEventListener("crm_whatsapp_unread_changed", handleUnreadUpdate);
    return () => window.removeEventListener("crm_whatsapp_unread_changed", handleUnreadUpdate);
  }, []);

  const toggleCollapse = () => {
    setIsCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem("crm_sidebar_collapsed", String(next));
      } catch (e) {}
      return next;
    });
  };

  const handleOpenSearch = () => {
    window.dispatchEvent(new CustomEvent("open-command-palette"));
  };

  return (
    <aside 
      className={`hidden md:flex flex-col bg-[var(--st-field)] border-r-[1.5px] border-[var(--st-line)] z-20 shrink-0 transition-all duration-200 ease-in-out select-none ${
        isCollapsed ? "w-[68px]" : "w-60"
      }`}
    >
      {/* Brand Header */}
      <div className={`h-16 flex items-center border-b border-[var(--st-line)] px-4 ${
        isCollapsed ? "justify-center" : "justify-between"
      }`}>
        <div className="flex items-center space-x-3 overflow-hidden">
          <div className="w-8 h-8 rounded-smctl overflow-hidden flex items-center justify-center shrink-0 bg-[var(--st-paper)] border border-[var(--st-line)]">
            <img src="/logo.png" alt="Stelar Interiors" width={32} height={32} style={{ width: 32, height: 32 }} className="w-full h-full object-contain p-0.5" />
          </div>
          {!isCollapsed && (
            <div className="min-w-0">
              <span className="font-bold text-[15.5px] text-[var(--st-walnut)] truncate block leading-tight tracking-[-0.01em]">
                {orgName}
              </span>
              <span className="text-[11.5px] font-semibold text-[var(--st-ink-2)] tracking-wide">
                Private Limited
              </span>
            </div>
          )}
        </div>

        {!isCollapsed && (
          <button
            type="button"
            onClick={toggleCollapse}
            className="p-1.5 rounded-smctl text-[var(--st-ink-2)] hover:text-[var(--st-walnut)] hover:bg-[var(--st-stone)] transition-colors"
            title="Collapse Sidebar"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Global Command Bar Trigger */}
      <div className="p-3 border-b border-[var(--st-line)]">
        {isCollapsed ? (
          <button
            type="button"
            onClick={handleOpenSearch}
            title="Search Leads & Team (Cmd + K)"
            className="w-full flex items-center justify-center p-2 rounded-smctl text-[var(--st-ink-2)] hover:text-[var(--st-walnut)] hover:bg-[var(--st-stone)] border border-transparent hover:border-[var(--st-line)] transition-all"
          >
            <Search className="w-4 h-4" />
          </button>
        ) : (
          <button
            type="button"
            onClick={handleOpenSearch}
            className="w-full flex items-center justify-between px-3 py-2 rounded-smctl bg-[var(--st-paper)] hover:bg-[var(--st-stone)] border-[1.5px] border-[var(--st-line)] hover:border-[var(--st-line-strong)] text-[var(--st-ink-2)] hover:text-[var(--st-walnut)] transition-all group cursor-pointer"
          >
            <span className="flex items-center space-x-2 text-[14.5px] font-medium">
              <Search className="w-3.5 h-3.5 text-[var(--st-ink-2)] group-hover:text-[var(--st-walnut)]" />
              <span>Search...</span>
            </span>
            <kbd className="text-[11.5px] font-semibold text-[var(--st-ink-2)] bg-[var(--st-field)] border border-[var(--st-line)] px-1.5 py-0.5 rounded font-mono">
              ⌘K
            </kbd>
          </button>
        )}
      </div>

      {/* Navigation Groups */}
      <div className="flex-1 overflow-y-auto overflow-x-hidden p-3 space-y-5 scrollbar-hide">
        {NAV_GROUPS.map((group, groupIdx) => {
          const isSiteVisitor = userRole === "SITE_VISITOR";
          const visibleItems = group.items.filter((item) => {
            if (item.adminOnly && !isAdmin) return false;
            if (item.callerOnly && (isAdmin || isSiteVisitor)) return false;
            if (item.visitorOnly && !isSiteVisitor) return false;
            if (item.hideForVisitor && isSiteVisitor) return false;
            return true;
          });

          if (visibleItems.length === 0) return null;

          return (
            <div key={group.title} className="space-y-1">
              {/* Group Label */}
              {!isCollapsed ? (
                <div className="px-2.5 pb-1 text-[12.5px] font-semibold text-[var(--st-ink-2)] tracking-wide">
                  {group.title}
                </div>
              ) : (
                groupIdx > 0 && <div className="border-t border-[var(--st-line)] my-2 mx-1" />
              )}

              {/* Group Links — Weight + Hairline (Sheet J-01) */}
              <div className="space-y-1">
                {visibleItems.map((item) => {
                  const Icon = item.icon;
                  const isActive = item.href === "/dashboard" 
                    ? pathname === "/dashboard" 
                    : pathname === item.href || (item.href !== "/" && pathname.startsWith(item.href));

                  const isWhatsAppItem = item.href === "/whatsapp";

                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      title={isCollapsed ? (isWhatsAppItem && waUnreadCount > 0 ? `WhatsApp (${waUnreadCount} unread)` : item.label) : undefined}
                      className={`relative flex items-center rounded-smctl transition-all ${
                        isCollapsed 
                          ? "justify-center p-2.5" 
                          : "px-3 py-2.5 space-x-3 text-[14.5px]"
                      } ${
                        isActive
                          ? "bg-[var(--st-stone)] text-[var(--st-walnut)] font-bold"
                          : "text-[var(--st-ink-2)] hover:text-[var(--st-walnut)] hover:bg-[var(--st-paper)] font-medium"
                      }`}
                    >
                      {isActive && !isCollapsed && (
                        <span className="absolute left-0 top-2 bottom-2 w-[2.5px] rounded-r bg-[var(--st-saffron)]" />
                      )}
                      <div className="relative shrink-0">
                        <Icon 
                          strokeWidth={isActive ? 2 : 1.5}
                          className={`transition-transform ${
                            isCollapsed ? "w-5 h-5" : "w-4 h-4"
                          } ${
                            isWhatsAppItem && waUnreadCount > 0 
                              ? "text-[var(--st-success)]" 
                              : isActive ? "text-[var(--st-walnut)]" : "text-[var(--st-ink-2)]"
                          }`} 
                        />
                        {isCollapsed && isWhatsAppItem && waUnreadCount > 0 && (
                          <span className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-[var(--st-success)] ring-2 ring-white animate-pulse" />
                        )}
                      </div>
                      {!isCollapsed && (
                        <span className="truncate flex-1">{item.label}</span>
                      )}
                      {!isCollapsed && isWhatsAppItem && waUnreadCount > 0 && (
                        <span className="px-1.5 py-0.5 text-[11.5px] font-bold bg-[var(--st-walnut)] text-[var(--st-paper)] rounded-chip leading-none tabular-nums">
                          {waUnreadCount}
                        </span>
                      )}
                      {!isCollapsed && isWhatsAppItem && waUnreadCount === 0 && (
                        <span className="text-[11.5px] font-semibold text-[var(--st-success)] bg-[var(--st-success-bg)] px-1.5 py-0.5 rounded-chip leading-none">
                          Live
                        </span>
                      )}
                      {!isCollapsed && isActive && !isWhatsAppItem && (
                        <span className="w-1.5 h-1.5 rounded-full bg-[var(--st-saffron)] shrink-0" />
                      )}
                    </Link>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>

      {/* Bottom Sidebar Footer */}
      <div className="p-3 border-t border-[var(--st-line)] bg-[var(--st-paper)]">
        {isCollapsed ? (
          <button
            type="button"
            onClick={toggleCollapse}
            title="Expand Sidebar"
            className="w-full flex items-center justify-center p-2 rounded-smctl text-[var(--st-ink-2)] hover:text-[var(--st-walnut)] hover:bg-[var(--st-stone)] transition-colors"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        ) : (
          <button
            type="button"
            onClick={toggleCollapse}
            className="w-full flex items-center justify-center space-x-2 py-2 px-3 rounded-smctl text-[13.5px] font-semibold text-[var(--st-ink-2)] hover:text-[var(--st-walnut)] hover:bg-[var(--st-stone)] transition-colors"
          >
            <PanelLeftClose className="w-3.5 h-3.5" />
            <span>Collapse sidebar</span>
          </button>
        )}
      </div>
    </aside>
  );
}
