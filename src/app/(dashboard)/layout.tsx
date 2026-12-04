import Link from "next/link";
import nextDynamic from "next/dynamic";
import OrganizationDropdown from "@/components/OrganizationDropdown";
import { 
  BarChart2, Search, UserPlus, PhoneCall, MapPin, AtSign, Filter, 
  Tag, TrendingUp, Bot, Link as LinkIcon, LayoutGrid, Users, Briefcase, BarChart3,
  Settings, Clock, Bell, ChevronDown, Headset, Plus, Sparkles, Code2, Calendar, Cloud, Download
, Activity, Radio} from "lucide-react";

import { getCurrentUser } from "@/app/actions/authActions";
import UserDropdown from "@/components/UserDropdown";
import NotificationBell from "@/components/NotificationBell";
import GlobalSoundWatcher from "@/components/GlobalSoundWatcher";
import Sidebar from "@/components/Sidebar";
import MobileBottomNav from "@/components/MobileBottomNav";
import MobileMenuButton from "@/components/MobileMenuButton";
import AddLeadButton from "@/components/AddLeadButton";
import prisma from "@/lib/prisma";

import { redirect } from "next/navigation";

// Client-only components that use browser APIs, sound, timers, or Capacitor native plugins
const PushNotificationInitializer = nextDynamic(() => import("@/components/PushNotificationInitializer"), { ssr: false });
const PendingLeadWatcher = nextDynamic(() => import("@/components/PendingLeadWatcher"), { ssr: false });
const FollowUpWatcher = nextDynamic(() => import("@/components/FollowUpWatcher"), { ssr: false });
const ActionRequiredWatcher = nextDynamic(() => import("@/components/ActionRequiredWatcher"), { ssr: false });
const DailySiteVisitsModal = nextDynamic(() => import("@/components/DailySiteVisitsModal"), { ssr: false });
const SmartCallManager = nextDynamic(() => import("@/components/SmartCallManager"), { ssr: false });
const AutoCallLogWatcher = nextDynamic(() => import("@/components/AutoCallLogWatcher"), { ssr: false });
const GlobalCommandPalette = nextDynamic(() => import("@/components/GlobalCommandPalette"), { ssr: false });
const WhatsAppNotificationWatcher = nextDynamic(() => import("@/components/WhatsAppNotificationWatcher"), { ssr: false });

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login");
  }
  
  const isAdmin = user.role === "ADMIN" || user.role === "ROOT";
  
  // Fetch pending tasks for the user
  let upcomingTasks: any[] = [];
  let globalSoundMuted = false;
  if (user) {
    try {
      const org = user?.organizationId ? await prisma.organization.findUnique({
        where: { id: user.organizationId },
        select: { customFieldLabels: true }
      }) : null;
      globalSoundMuted = Boolean((org?.customFieldLabels as any)?.globalSoundMuted);
    } catch (e) {
      // default false
    }

    try {
      upcomingTasks = await prisma.task.findMany({
        where: { 
          ...(isAdmin ? (user.role === 'ROOT' ? {} : { lead: { organizationId: user.organizationId } }) : { OR: [{ userId: user.id }, { lead: { assignedToId: user.id } }] }),
          isCompleted: false,
          lead: {
            status: { notIn: ["Site visit done", "Junk", "Lost", "Won"] },
            scoreSiteVisit: { not: "Done" }
          }
        },
        include: { 
          lead: { 
            select: { 
              name: true, 
              status: true, 
              scoreSiteVisit: true 
            } 
          } 
        },
        orderBy: { id: "desc" },
        take: 50
      });
    } catch (e) {
      console.warn("Failed to fetch upcoming tasks:", e);
    }
  }

  return (
    <>
      <PushNotificationInitializer userId={user?.id} />
      {user?.role === 'TELECALLER' && <PendingLeadWatcher userId={user?.id} />}
      {user?.role === 'TELECALLER' && <FollowUpWatcher />}
      {user?.role === 'TELECALLER' && <ActionRequiredWatcher />}
      <DailySiteVisitsModal tasks={upcomingTasks} />
      <SmartCallManager currentUserId={user?.id} />
      <AutoCallLogWatcher userId={user?.id} />
      <GlobalCommandPalette isAdmin={isAdmin} userRole={user?.role} />
      <GlobalSoundWatcher initialMuted={globalSoundMuted} />
      <WhatsAppNotificationWatcher />
      <div className="flex h-screen bg-[var(--st-paper)] text-[var(--st-ink)] font-sans flex-col md:flex-row overflow-hidden">

      {/* Modern Collapsible Desktop Sidebar */}
      <Sidebar isAdmin={isAdmin} userRole={user?.role} orgName={user?.organization?.name || "Stelar CRM"} />

      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* Top Header — Walnut Architectural Band (Sheet C-01 / Sheet F-01) */}
        <header className="bg-[var(--st-walnut)] text-[var(--st-paper)] border-b border-[var(--st-walnut-press)] z-[100] relative shrink-0 pt-[env(safe-area-inset-top,0px)] st-dark">
          <div className="h-14 sm:h-16 flex items-center justify-between px-3 md:px-6">
            <div className="flex items-center space-x-2 sm:space-x-3 overflow-hidden min-w-0">
              <MobileMenuButton />
              <div className="w-8 h-8 rounded-smctl overflow-hidden flex items-center justify-center shrink-0 border border-[#F8F7F4]/20 bg-[#2A1A0F]">
                <svg width="20" height="20" viewBox="0 0 100 100" fill="none" aria-hidden="true">
                  <path d="M96,50 L95.3,50.5 C71,52 52,71 50.5,95.3 L50,96 L49.5,95.3 C48,71 29,52 4.7,50.5 L4,50 L4.7,49.5 C29,48 48,29 49.5,4.7 L50,4 L50.5,4.7 C52,29 71,48 95.3,49.5 Z" stroke="#F8F7F4" strokeWidth="4" />
                  <path d="M78,50 C62,51 51,62 50,78 C49,62 38,51 22,50 C38,49 49,38 50,22 C51,38 62,49 78,50 Z" stroke="#F8F7F4" strokeWidth="2.5" />
                </svg>
              </div>
              <span className="font-bold text-[16px] md:text-[16px] truncate max-w-[140px] xs:max-w-[170px] sm:max-w-xs md:max-w-none text-[var(--st-paper)] tracking-[-0.01em]">
                {user?.organization?.name || "Stelar Interiors"}
              </span>
            </div>
            
            <div className="flex items-center space-x-2 sm:space-x-3 md:space-x-4 shrink-0">
              <NotificationBell tasks={upcomingTasks} />
              <AddLeadButton isAdmin={isAdmin} />
              <UserDropdown 
                initials={user?.name?.split(" ").map(p => p[0]).join("").slice(0, 2).toUpperCase() || "SI"}  
                name={user?.name || "Unknown"} 
                email={user?.email || ""} 
                isAdmin={isAdmin}
              />
            </div>
          </div>
        </header>

        {/* Page Content */}
        <main className="flex-1 overflow-y-auto overflow-x-hidden bg-[var(--st-paper)] p-0 md:p-6 pb-20 md:pb-6 w-full max-w-full">
          {children}
        </main>
      </div>

      {/* Mobile Bottom Navigation */}
      <MobileBottomNav 
        isAdmin={isAdmin} 
        userRole={user?.role} 
        orgName={user?.organization?.name || "Stelar CRM"}
        userName={user?.name || "Admin"}
        userEmail={user?.email || ""}
      />
    </div>
    </>
  );
}

export const dynamic = 'force-dynamic';

