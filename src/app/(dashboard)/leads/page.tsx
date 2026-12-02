import { Search, ChevronDown } from "lucide-react";
import { getLeads, getUniqueCities, getAutoFollowUpCount } from "@/app/actions/leadActions";
import { getOrganizationSettings } from "@/app/actions/settingsActions";
import LeadsHeaderActions from "@/components/LeadsHeaderActions";
import LeadsFilterDropdowns from "@/components/LeadsFilterDropdowns";
import LeadsTableClient from "@/components/LeadsTableClient";
import LeadsKanbanClient from "@/components/LeadsKanbanClient";
import SearchBar from "@/components/SearchBar";
import LeadsFilterTracker from "@/components/LeadsFilterTracker";

import { getCurrentUser } from "@/app/actions/authActions";
import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export default async function LeadsPage({ searchParams }: { searchParams: { [key: string]: string | string[] | undefined } }) {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login");
  }
  if (user?.role === "SITE_VISITOR") {
    redirect("/dashboard");
  }
  const isAdmin = user?.role === "ADMIN" || user?.role === "ROOT";

  const query = typeof searchParams.query === "string" ? searchParams.query : undefined;
  const searchField = typeof searchParams.searchField === "string" ? searchParams.searchField : undefined;
  const status = searchParams.status as string | string[] | undefined;
  const pastStatus = searchParams.pastStatus as string | string[] | undefined;
  const callStatus = searchParams.callStatus as string | string[] | undefined;
  const city = searchParams.city as string | string[] | undefined;
  const source = typeof searchParams.source === "string" ? searchParams.source : undefined;
  const assigned = typeof searchParams.assigned === "string" ? searchParams.assigned : undefined;
  const active = searchParams.active === "true";
  const startDate = typeof searchParams.startDate === "string" ? searchParams.startDate : undefined;
  const endDate = typeof searchParams.endDate === "string" ? searchParams.endDate : undefined;
  const tag = typeof searchParams.tag === "string" ? searchParams.tag : undefined;
  const stage = typeof searchParams.stage === "string" ? searchParams.stage : undefined;
  const autoFollowUp = searchParams.autoFollowUp === "true" || searchParams.autoFollowUp === "1";
  const violations = searchParams.violations === "true" || searchParams.violations === "1";
  const includeHiddenForms = isAdmin && (searchParams.includeHiddenForms === "true" || searchParams.includeHiddenForms === "1");

  const dbLeads = await getLeads(query, searchField, status, source, assigned, active, startDate, endDate, tag, city, stage, autoFollowUp, violations, pastStatus, includeHiddenForms, callStatus);
  const settings = await getOrganizationSettings();
  const rawCities = await getUniqueCities();
  const uniqueCities = (rawCities || []).filter((c): c is string => typeof c === 'string' && c.length > 0);
  const autoFollowUpCount = await getAutoFollowUpCount();
  const customTags = (settings?.customTags as any[]) || [{name: "Potential lead", color: "#3b82f6"}, {name: "Future potential lead", color: "#8b5cf6"}];

  return (
    <div className="w-full max-w-full min-h-full bg-white flex flex-col md:-m-6">
      <LeadsFilterTracker />
      <LeadsHeaderActions isAdmin={isAdmin} includeHiddenForms={includeHiddenForms} />

      {includeHiddenForms && (
        <div className="mx-3 sm:mx-4 md:mx-6 mt-2.5 px-3 py-2 rounded-lg bg-amber-50 border border-amber-200 text-amber-900 text-xs flex items-center justify-between gap-2">
          <span>
            <strong>Admin Audit View:</strong> Including leads from hidden Meta Lead Forms. Callers do not see hidden forms.
          </span>
          <a href="/leads" className="font-bold text-[#4f46e5] hover:underline shrink-0">
            Show Visible Only
          </a>
        </div>
      )}

      {/* Stage Tabs (ROOT only) */}
      {user?.role === "ROOT" && (
        <div className="px-3 sm:px-4 md:px-6 pt-3 flex space-x-3 border-b border-gray-200 overflow-x-auto no-scrollbar w-full max-w-full">
          <a href="?stage=" className={`pb-2 text-sm font-medium whitespace-nowrap ${!stage ? 'border-b-2 border-[#4f46e5] text-[#4f46e5]' : 'text-gray-500 hover:text-gray-700'}`}>All Leads</a>
          <a href="?stage=converting" className={`pb-2 text-sm font-medium whitespace-nowrap ${stage === 'converting' ? 'border-b-2 border-[#4f46e5] text-[#4f46e5]' : 'text-gray-500 hover:text-gray-700'}`}>Converting</a>
          <a href="?stage=converted" className={`pb-2 text-sm font-medium whitespace-nowrap ${stage === 'converted' ? 'border-b-2 border-[#4f46e5] text-[#4f46e5]' : 'text-gray-500 hover:text-gray-700'}`}>Converted</a>
          <a href="?stage=junk" className={`pb-2 text-sm font-medium whitespace-nowrap ${stage === 'junk' ? 'border-b-2 border-[#4f46e5] text-[#4f46e5]' : 'text-gray-500 hover:text-gray-700'}`}>Junk</a>
        </div>
      )}

      {/* Search & Filters */}
      <div className="px-3 sm:px-4 md:px-6 py-2.5 sm:py-3 border-b border-gray-100 flex flex-col gap-2.5 bg-[#FDFDFD] relative z-50 w-full max-w-full">
        <div className="w-full">
          <SearchBar />
        </div>
        <div className="w-full relative z-40">
          <LeadsFilterDropdowns customTags={customTags} uniqueCities={uniqueCities} autoFollowUpCount={autoFollowUpCount} />
        </div>
      </div>

      {/* View Switcher is typically added in LeadsHeaderActions, but we check searchParams here */}
      {searchParams.view === "kanban" ? (
        <LeadsKanbanClient leads={dbLeads} />
      ) : (
        <LeadsTableClient leads={dbLeads} totalLeads={dbLeads.length} customTags={customTags} isAdmin={isAdmin} />
      )}

    </div>
  );
}
