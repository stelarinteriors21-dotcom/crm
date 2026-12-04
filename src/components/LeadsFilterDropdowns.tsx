"use client";

import React, { useState, useRef, useEffect } from "react";
import { ChevronDown, Search, PhoneCall, Layers } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { getCallers } from "@/app/actions/leadActions";
import { CALL_STATUS_OPTIONS, CALL_STATUS_COLORS, LEAD_STATUS_COLORS, PIPELINE_STAGE_GROUPS } from "@/lib/constants";

export default function LeadsFilterDropdowns({ 
  customTags = [], 
  uniqueCities = [],
  autoFollowUpCount = 0
}: { 
  customTags?: any[]; 
  uniqueCities?: string[];
  autoFollowUpCount?: number;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();

  const [assigneeOpen, setAssigneeOpen] = useState(false);
  const [tagMenuOpen, setTagMenuOpen] = useState(false);
  const [statusMenuOpen, setStatusMenuOpen] = useState(false);
  const [statusTab, setStatusTab] = useState<"stage" | "call">("stage");
  const [dateMenuOpen, setDateMenuOpen] = useState(false);
  const [cityMenuOpen, setCityMenuOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const initialStatus = searchParams.get("status");
  const initialCallStatus = searchParams.get("callStatus");
  const initialCity = searchParams.get("city");
  
  const [selectedCity, setSelectedCity] = useState<string[]>(
    initialCity ? initialCity.split(",") : []
  );

  const [selectedStatus, setSelectedStatus] = useState<string[]>(
    initialStatus ? initialStatus.split(",") : []
  );

  const [selectedCallStatus, setSelectedCallStatus] = useState<string[]>(
    initialCallStatus ? initialCallStatus.split(",") : []
  );
  
  const initialStartDate = searchParams.get("startDate") || "";
  const initialEndDate = searchParams.get("endDate") || "";
  const [startDate, setStartDate] = useState<string>(initialStartDate);
  const [endDate, setEndDate] = useState<string>(initialEndDate);

  const initialAssignee = searchParams.get("assigned") || "";
  const [selectedAssignee, setSelectedAssignee] = useState<string>(initialAssignee);

  const initialTag = searchParams.get("tag") || "All";
  const [selectedTag, setSelectedTag] = useState<string>(initialTag);
  const isAutoFollowUp = searchParams.get("autoFollowUp") === "true" || searchParams.get("autoFollowUp") === "1";
  const isViolations = searchParams.get("violations") === "true" || searchParams.get("violations") === "1";

  const toggleAutoFollowUp = () => {
    const params = new URLSearchParams(searchParams.toString());
    if (isAutoFollowUp) {
      params.delete("autoFollowUp");
    } else {
      params.set("autoFollowUp", "true");
    }
    router.push(`?` + params.toString());
  };

  const toggleViolations = () => {
    const params = new URLSearchParams(searchParams.toString());
    if (isViolations) {
      params.delete("violations");
    } else {
      params.set("violations", "true");
    }
    router.push(`?` + params.toString());
  };
  
  const [callers, setCallers] = useState<any[]>([]);

  const TAG_OPTIONS = ["All", ...customTags.map((t: any) => t.name)];

  useEffect(() => {
    async function fetchCallers() {
      const data = await getCallers();
      setCallers(data);
    }
    fetchCallers();
  }, []);

  // Sync state if searchParams change externally (e.g. back button navigation)
  useEffect(() => {
    const s = searchParams.get("status");
    setSelectedStatus(s ? s.split(",") : []);

    const cs = searchParams.get("callStatus");
    setSelectedCallStatus(cs ? cs.split(",") : []);

    const c = searchParams.get("city");
    setSelectedCity(c ? c.split(",") : []);

    setStartDate(searchParams.get("startDate") || "");
    setEndDate(searchParams.get("endDate") || "");
    setSelectedAssignee(searchParams.get("assigned") || "");
    setSelectedTag(searchParams.get("tag") || "All");
  }, [searchParams]);

  const closeAllMenus = () => {
    setAssigneeOpen(false);
    setTagMenuOpen(false);
    setStatusMenuOpen(false);
    setCityMenuOpen(false);
    setDateMenuOpen(false);
  };

  const toggleMenu = (menu: "assignee" | "tag" | "status" | "city" | "date") => {
    setAssigneeOpen(menu === "assignee" ? !assigneeOpen : false);
    setTagMenuOpen(menu === "tag" ? !tagMenuOpen : false);
    setStatusMenuOpen(menu === "status" ? !statusMenuOpen : false);
    setCityMenuOpen(menu === "city" ? !cityMenuOpen : false);
    setDateMenuOpen(menu === "date" ? !dateMenuOpen : false);
  };

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setAssigneeOpen(false);
        setTagMenuOpen(false);
        setStatusMenuOpen(false);
        setCityMenuOpen(false);
        setDateMenuOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const updateURL = (key: string, value: string) => {
    const params = new URLSearchParams(searchParams.toString());
    if (value && value !== "All Time" && value !== "all" && value !== "All") {
      params.set(key, value);
    } else {
      params.delete(key);
    }
    router.push(`?` + params.toString());
  };

  const applyDateRange = () => {
    const params = new URLSearchParams(searchParams.toString());
    if (startDate) params.set("startDate", startDate);
    else params.delete("startDate");

    if (endDate) params.set("endDate", endDate);
    else params.delete("endDate");
    
    router.push(`?` + params.toString());
    setDateMenuOpen(false); setCityMenuOpen(false);
  };

  const clearDateRange = () => {
    setStartDate("");
    setEndDate("");
    const params = new URLSearchParams(searchParams.toString());
    params.delete("startDate");
    params.delete("endDate");
    router.push(`?` + params.toString());
    setDateMenuOpen(false); setCityMenuOpen(false);
  };

  const toggleStatus = (s: string) => {
    setSelectedStatus(prev => prev.includes(s) ? prev.filter(x => x !== s) : [...prev, s]);
  };

  const toggleCallStatus = (s: string) => {
    setSelectedCallStatus(prev => prev.includes(s) ? prev.filter(x => x !== s) : [...prev, s]);
  };

  const applyMasterStatus = () => {
    const params = new URLSearchParams(searchParams.toString());
    if (selectedStatus.length > 0) {
      params.set("status", selectedStatus.join(","));
    } else {
      params.delete("status");
    }
    if (selectedCallStatus.length > 0) {
      params.set("callStatus", selectedCallStatus.join(","));
    } else {
      params.delete("callStatus");
    }
    params.delete("pastStatus");
    router.push(`?` + params.toString());
    setStatusMenuOpen(false);
  };

  const clearAllStatuses = () => {
    setSelectedStatus([]);
    setSelectedCallStatus([]);
    const params = new URLSearchParams(searchParams.toString());
    params.delete("status");
    params.delete("callStatus");
    params.delete("pastStatus");
    router.push(`?` + params.toString());
    setStatusMenuOpen(false);
  };

  const clearStageStatuses = () => {
    setSelectedStatus([]);
  };

  const clearCallStatuses = () => {
    setSelectedCallStatus([]);
  };

  const toggleCity = (c: string) => {
    setSelectedCity(prev => prev.includes(c) ? prev.filter(x => x !== c) : [...prev, c]);
  };

  const applyCity = () => {
    updateURL("city", selectedCity.length > 0 ? selectedCity.join(",") : "");
    setCityMenuOpen(false);
  };

  const clearCity = () => {
    setSelectedCity([]);
    updateURL("city", "");
    setCityMenuOpen(false);
  };

  const handleAssigneeChange = (id: string) => {
    setSelectedAssignee(id);
    updateURL("assigned", id);
    setAssigneeOpen(false); setCityMenuOpen(false);
  };

  const handleTagChange = (tag: string) => {
    setSelectedTag(tag);
    updateURL("tag", tag);
    setTagMenuOpen(false); setCityMenuOpen(false);
  };

  return (
    <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 relative z-50 py-0.5" ref={dropdownRef}>
      {/* Violations Quick Filter */}
      <button 
        type="button"
        onClick={toggleViolations}
        className={`flex items-center text-xs font-bold border rounded px-2.5 sm:px-3 py-1.5 transition-all whitespace-nowrap shrink-0 cursor-pointer shadow-2xs ${
          isViolations 
            ? 'bg-red-600 text-white border-red-700 shadow-red-600/20 ring-2 ring-red-300' 
            : 'text-red-700 bg-red-50 hover:bg-red-100/80 border-red-200'
        }`}
        title="Filter leads with urgent workflow violations"
      >
        <span className={`w-2 h-2 rounded-full mr-1.5 ${isViolations ? 'bg-white' : 'bg-red-600 animate-pulse'}`} />
        Violations
      </button>

      {/* Auto Follow-up Quick Filter */}
      <button 
        type="button"
        onClick={toggleAutoFollowUp}
        className={`flex items-center text-xs font-bold border rounded px-2.5 sm:px-3 py-1.5 transition-all whitespace-nowrap shrink-0 cursor-pointer shadow-2xs ${
          isAutoFollowUp 
            ? 'bg-amber-500 text-white border-amber-600 shadow-amber-500/20 ring-2 ring-amber-300' 
            : 'text-amber-800 bg-amber-50 hover:bg-amber-100/80 border-amber-200'
        }`}
        title="Filter leads automatically moved to follow-up after 24h of inactivity"
      >
        <span className={`w-2 h-2 rounded-full mr-1.5 ${isAutoFollowUp ? 'bg-white' : 'bg-amber-500 animate-pulse'}`} />
        Auto Follow-up
      </button>

      {/* Assignee Filter */}
      <div className="relative shrink-0">
        <button 
          type="button"
          onClick={() => toggleMenu("assignee")}
          className={`flex items-center text-xs font-medium border rounded px-2.5 sm:px-3 py-1.5 transition-colors whitespace-nowrap shrink-0 ${
            selectedAssignee ? 'bg-purple-50 text-[#3D2616] border-purple-200' : 'text-gray-600 border-gray-200 hover:bg-gray-50'
          }`}
        >
          Assignee {selectedAssignee && selectedAssignee !== "all" && "(1)"} <ChevronDown className="w-3 h-3 ml-1.5" />
        </button>
        
        {assigneeOpen && (
          <>
            <div className="fixed inset-0 bg-black/20 sm:hidden z-[190]" onClick={closeAllMenus} />
            <div className="fixed left-3 right-3 top-28 sm:top-full sm:absolute sm:left-0 sm:right-auto sm:mt-1 sm:w-64 max-h-[75vh] sm:max-h-96 bg-white border border-gray-200 rounded-xl shadow-2xl z-[200] overflow-hidden flex flex-col">
              <div className="p-3 border-b border-gray-100 flex justify-between items-center bg-gray-50/50">
                <span className="text-sm font-semibold text-gray-700">Assignees</span>
                <span className="text-xs text-[#3D2616] cursor-pointer" onClick={() => handleAssigneeChange("all")}>Clear All</span>
              </div>
              <div className="p-2 overflow-y-auto max-h-72">
                <label className="flex items-center text-[14.5px] text-gray-700 cursor-pointer hover:bg-gray-50 px-2 py-2 rounded mb-1">
                  <input 
                    type="radio" 
                    name="assignee"
                    checked={!selectedAssignee || selectedAssignee === "all"}
                    onChange={() => handleAssigneeChange("all")}
                    className="w-3.5 h-3.5 mr-3 border-gray-300 rounded text-[#3D2616] focus:ring-[#3D2616]" 
                  /> 
                  <span className="font-medium">Anyone</span>
                </label>
                <label className="flex items-center text-[14.5px] text-gray-700 cursor-pointer hover:bg-gray-50 px-2 py-2 rounded mb-1 border-b border-gray-100 pb-2">
                  <input 
                    type="radio" 
                    name="assignee"
                    checked={selectedAssignee === "unassigned"}
                    onChange={() => handleAssigneeChange("unassigned")}
                    className="w-3.5 h-3.5 mr-3 border-gray-300 rounded text-[#3D2616] focus:ring-[#3D2616]" 
                  /> 
                  <span className="font-medium text-amber-700 flex items-center">
                    <span className="w-2 h-2 rounded-full bg-amber-400 mr-2 shrink-0" />
                    Unassigned
                  </span>
                </label>
                {callers.map(caller => (
                  <label key={caller.id} className="flex items-center text-[14.5px] text-gray-700 cursor-pointer hover:bg-gray-50 px-2 py-2 rounded mb-1">
                    <input 
                      type="radio" 
                      name="assignee"
                      checked={selectedAssignee === caller.id}
                      onChange={() => handleAssigneeChange(caller.id)}
                      className="w-3.5 h-3.5 mr-3 border-gray-300 rounded text-[#3D2616] focus:ring-[#3D2616]" 
                    /> 
                    <span className="font-medium">{caller.name}</span>
                  </label>
                ))}
              </div>
            </div>
          </>
        )}
      </div>

      {/* Tag Filter */}
      <div className="relative shrink-0">
        <button 
          type="button"
          onClick={() => toggleMenu("tag")}
          className={`flex items-center text-xs font-medium border rounded px-2.5 sm:px-3 py-1.5 transition-colors whitespace-nowrap shrink-0 ${
            selectedTag && selectedTag !== "All" ? 'bg-purple-50 text-[#3D2616] border-purple-200' : 'text-gray-600 border-gray-200 hover:bg-gray-50'
          }`}
        >
          Tag {selectedTag && selectedTag !== "All" && "(1)"} <ChevronDown className="w-3 h-3 ml-1.5" />
        </button>
        
        {tagMenuOpen && (
          <>
            <div className="fixed inset-0 bg-black/20 sm:hidden z-[190]" onClick={closeAllMenus} />
            <div className="fixed left-3 right-3 top-28 sm:top-full sm:absolute sm:left-0 sm:right-auto sm:mt-1 sm:w-64 max-h-[75vh] sm:max-h-96 bg-white border border-gray-200 rounded-xl shadow-2xl z-[200] overflow-hidden flex flex-col">
              <div className="p-3 border-b border-gray-100 flex justify-between items-center bg-gray-50/50">
                <span className="text-sm font-semibold text-gray-700">Tags</span>
                <span className="text-xs text-[#3D2616] cursor-pointer" onClick={() => handleTagChange("All")}>Clear All</span>
              </div>
              <div className="p-2 overflow-y-auto max-h-72">
                {TAG_OPTIONS.map(tagOption => {
                  const tagColor = customTags.find((t: any) => t.name === tagOption)?.color;
                  return (
                    <label key={tagOption} className="flex items-center text-[14.5px] text-gray-700 cursor-pointer hover:bg-gray-50 px-2 py-2 rounded mb-1">
                      <input 
                        type="radio" 
                        name="tag"
                        value={tagOption}
                        checked={selectedTag === tagOption}
                        onChange={() => handleTagChange(tagOption)}
                        className="w-3.5 h-3.5 mr-3 border-gray-300 text-[#3D2616] focus:ring-[#3D2616]" 
                      /> 
                      {tagColor && <span className="w-2.5 h-2.5 rounded-full mr-2" style={{ backgroundColor: tagColor }} />}
                      <span className="font-medium">{tagOption === "All" ? "All Tags" : tagOption}</span>
                    </label>
                  );
                })}
              </div>
            </div>
          </>
        )}
      </div>

      {/* Unified Status Filter (Pipeline Stage & Call Status) */}
      <div className="relative shrink-0">
        <button 
          type="button"
          onClick={() => toggleMenu("status")}
          className={`flex items-center text-xs font-medium border rounded px-2.5 sm:px-3 py-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            (selectedStatus.length > 0 || selectedCallStatus.length > 0)
              ? 'bg-purple-50 text-[#3D2616] border-purple-200 font-bold shadow-2xs' 
              : 'text-gray-600 border-gray-200 hover:bg-gray-50'
          }`}
          title="Filter leads by Pipeline Stage and Call Status"
        >
          Stage / Call {(selectedStatus.length + selectedCallStatus.length) > 0 && `(${selectedStatus.length + selectedCallStatus.length})`} <ChevronDown className="w-3 h-3 ml-1.5" />
        </button>

        {statusMenuOpen && (
          <>
            <div className="fixed inset-0 bg-black/20 sm:hidden z-[190]" onClick={closeAllMenus} />
            <div className="fixed left-3 right-3 top-28 sm:top-full sm:absolute sm:left-auto sm:right-0 sm:mt-1 sm:w-80 max-h-[85vh] sm:max-h-[34rem] bg-white border border-gray-200 rounded-xl shadow-2xl z-[200] overflow-hidden flex flex-col">
              {/* Header */}
              <div className="p-3 border-b border-gray-100 flex justify-between items-center bg-gray-50/70">
                <div>
                  <span className="text-sm font-bold text-gray-800 block">Stage & Call Filter</span>
                  <span className="text-[11.5px] text-gray-500">Combine deal milestones & call reachability</span>
                </div>
                {(selectedStatus.length > 0 || selectedCallStatus.length > 0) && (
                  <button 
                    type="button"
                    className="text-xs text-red-600 hover:text-red-700 font-semibold cursor-pointer" 
                    onClick={clearAllStatuses}
                  >
                    Clear All
                  </button>
                )}
              </div>

              {/* Segmented Tab Navigation: Pipeline Stage vs Call Status */}
              <div className="p-1.5 bg-gray-100/80 border-b border-gray-200 flex gap-1">
                <button
                  type="button"
                  onClick={() => setStatusTab("stage")}
                  className={`flex-1 py-1.5 px-2 rounded-lg text-xs font-semibold transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                    statusTab === "stage"
                      ? "bg-white text-[#3D2616] shadow-xs"
                      : "text-gray-600 hover:text-gray-900 hover:bg-white/50"
                  }`}
                >
                  <span>Pipeline Stage</span>
                  {selectedStatus.length > 0 && (
                    <span className="px-1.5 py-0.2 bg-purple-100 text-[#3D2616] rounded-full text-[11.5px] font-bold">
                      {selectedStatus.length}
                    </span>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => setStatusTab("call")}
                  className={`flex-1 py-1.5 px-2 rounded-lg text-xs font-semibold transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                    statusTab === "call"
                      ? "bg-white text-blue-700 shadow-xs"
                      : "text-gray-600 hover:text-gray-900 hover:bg-white/50"
                  }`}
                >
                  <span>Call Status</span>
                  {selectedCallStatus.length > 0 && (
                    <span className="px-1.5 py-0.2 bg-blue-100 text-blue-700 rounded-full text-[11.5px] font-bold">
                      {selectedCallStatus.length}
                    </span>
                  )}
                </button>
              </div>

              {/* Body Area */}
              <div className="flex-1 overflow-y-auto max-h-72 p-2 divide-y divide-gray-100">
                {statusTab === "stage" ? (
                  <div className="space-y-3">
                    <div className="p-2 bg-purple-50/70 border border-purple-100 rounded-lg text-purple-900 text-xs">
                      <p className="font-semibold flex items-center">
                        <Layers className="w-3.5 h-3.5 mr-1 text-[#3D2616]" />
                        Deal & Work Milestones
                      </p>
                      <p className="text-[12.5px] text-purple-700 mt-0.5">
                        Never overwritten by phone calls. Select one or more milestones (e.g. Site Visit Done or Quotation Shared).
                      </p>
                    </div>

                    {selectedStatus.length > 0 && (
                      <div className="flex justify-between items-center px-1">
                        <span className="text-[12.5px] font-semibold text-purple-800">{selectedStatus.length} stage(s) selected</span>
                        <button type="button" onClick={clearStageStatuses} className="text-[12.5px] text-[#3D2616] hover:underline">
                          Clear Stages
                        </button>
                      </div>
                    )}

                    {PIPELINE_STAGE_GROUPS.map(group => (
                      <div key={group.category} className="space-y-1">
                        <div className="px-2 pt-1 pb-0.5">
                          <span className="text-[12.5px] font-bold text-gray-800 tracking-wide block">{group.category}</span>
                          <span className="text-[11.5px] text-gray-400 block">{group.description}</span>
                        </div>
                        <div className="space-y-0.5">
                          {group.statuses.map(s => {
                            const colorClass = LEAD_STATUS_COLORS[s] ?? "bg-gray-400 text-white";
                            return (
                              <label key={s} className="flex items-center text-[12.5px] text-gray-700 cursor-pointer hover:bg-gray-50 px-2 py-1.5 rounded transition-colors">
                                <input 
                                  type="checkbox" 
                                  checked={selectedStatus.includes(s)}
                                  onChange={() => toggleStatus(s)}
                                  className="w-3.5 h-3.5 mr-2.5 border-gray-300 rounded text-[#3D2616] focus:ring-[#3D2616]" 
                                /> 
                                <span className={`w-2 h-2 rounded-full mr-2 shrink-0 ${colorClass}`} />
                                <span className="truncate">{s}</span>
                              </label>
                            );
                          })}
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div>
                    {/* Quick Filter: Violations */}
                    <div className="p-1.5 mb-1.5 border border-red-100 rounded-lg bg-red-50/70">
                      <label className="flex items-center text-[13.5px] font-bold text-red-900 cursor-pointer hover:bg-red-100/70 px-2 py-1 rounded transition-colors">
                        <input 
                          type="checkbox" 
                          checked={isViolations}
                          onChange={() => {
                            toggleViolations();
                            setStatusMenuOpen(false);
                          }}
                          className="w-3.5 h-3.5 mr-2.5 border-red-300 rounded text-red-600 focus:ring-red-500" 
                        /> 
                        🚨 Filter Workflow Violations
                      </label>
                    </div>

                    {/* Quick Filter: Auto Follow-up */}
                    <div className="p-1.5 mb-2 border border-amber-100 rounded-lg bg-amber-50/70">
                      <label className="flex items-center text-[13.5px] font-bold text-amber-900 cursor-pointer hover:bg-amber-100/70 px-2 py-1 rounded transition-colors">
                        <input 
                          type="checkbox" 
                          checked={isAutoFollowUp}
                          onChange={() => {
                            toggleAutoFollowUp();
                            setStatusMenuOpen(false);
                          }}
                          className="w-3.5 h-3.5 mr-2.5 border-amber-300 rounded text-amber-600 focus:ring-amber-500" 
                        /> 
                        ⚡ Filter Auto Follow-up
                      </label>
                    </div>

                    <div className="p-2 mb-2 bg-blue-50/70 border border-blue-100 rounded-lg text-blue-900 text-xs">
                      <p className="font-semibold flex items-center">
                        <PhoneCall className="w-3.5 h-3.5 mr-1 text-blue-600" />
                        Call Reachability Status
                      </p>
                      <p className="text-[12.5px] text-blue-700 mt-0.5">
                        Updates automatically on every call attempt without overwriting your Pipeline Stage.
                      </p>
                    </div>

                    {/* Call Status Options */}
                    <div className="space-y-0.5">
                      <div className="flex justify-between items-center px-2 py-1">
                        <span className="text-[11.5px] uppercase font-bold text-gray-400">All Call Statuses</span>
                        {selectedCallStatus.length > 0 && (
                          <button type="button" onClick={clearCallStatuses} className="text-[12.5px] text-gray-500 hover:text-gray-800">
                            Clear ({selectedCallStatus.length})
                          </button>
                        )}
                      </div>
                      {CALL_STATUS_OPTIONS.map(cs => {
                        const badgeClass = CALL_STATUS_COLORS[cs] ?? "bg-slate-100 text-slate-700";
                        return (
                          <label key={cs} className="flex items-center text-[14.5px] text-gray-700 cursor-pointer hover:bg-gray-50 px-2 py-1.5 rounded transition-colors">
                            <input 
                              type="checkbox" 
                              checked={selectedCallStatus.includes(cs)}
                              onChange={() => toggleCallStatus(cs)}
                              className="w-3.5 h-3.5 mr-2.5 border-gray-300 rounded text-blue-600 focus:ring-blue-500" 
                            /> 
                            <span className={`px-2 py-0.5 rounded text-[12.5px] font-semibold ${badgeClass}`}>{cs}</span>
                          </label>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              {/* Footer with active chips and Apply button */}
              <div className="p-3 border-t border-gray-100 bg-gray-50/50 flex flex-col gap-2">
                {(selectedStatus.length > 0 || selectedCallStatus.length > 0) && (
                  <div className="flex flex-wrap gap-1 max-h-16 overflow-y-auto">
                    {selectedStatus.map(s => (
                      <span key={`stage-${s}`} className="inline-flex items-center text-[11.5px] bg-purple-100 text-purple-800 px-1.5 py-0.5 rounded font-medium">
                        Stage: {s}
                        <button type="button" onClick={() => toggleStatus(s)} className="ml-1 text-purple-600 hover:text-purple-900 font-bold cursor-pointer">×</button>
                      </span>
                    ))}
                    {selectedCallStatus.map(cs => (
                      <span key={`call-${cs}`} className="inline-flex items-center text-[11.5px] bg-blue-100 text-blue-800 px-1.5 py-0.5 rounded font-medium">
                        Call: {cs}
                        <button type="button" onClick={() => toggleCallStatus(cs)} className="ml-1 text-blue-600 hover:text-blue-900 font-bold cursor-pointer">×</button>
                      </span>
                    ))}
                  </div>
                )}

                <div className="flex items-center gap-2">
                  <button 
                    type="button"
                    onClick={applyMasterStatus} 
                    className="flex-1 bg-[#3D2616] hover:bg-purple-800 text-white text-xs font-bold py-2 rounded-lg transition-colors shadow-xs cursor-pointer"
                  >
                    Apply Filter {(selectedStatus.length + selectedCallStatus.length) > 0 && `(${selectedStatus.length + selectedCallStatus.length})`}
                  </button>
                  <button 
                    type="button"
                    onClick={() => setStatusMenuOpen(false)} 
                    className="px-3 py-2 border border-gray-200 text-gray-600 hover:bg-gray-100 rounded-lg text-xs font-medium transition-colors cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            </div>
          </>
        )}
      </div>

      {/* City Filter */}
      <div className="relative shrink-0">
        <button 
          type="button"
          onClick={() => toggleMenu("city")}
          className={`flex items-center text-xs font-medium border rounded px-2.5 sm:px-3 py-1.5 transition-colors whitespace-nowrap shrink-0 ${
            selectedCity.length > 0 
              ? 'bg-purple-50 text-[#3D2616] border-purple-200' 
              : 'text-gray-600 border-gray-200 hover:bg-gray-50'
          }`}
        >
          City {selectedCity.length > 0 && `(${selectedCity.length})`} <ChevronDown className="w-3 h-3 ml-1.5" />
        </button>
        {cityMenuOpen && (
          <>
            <div className="fixed inset-0 bg-black/20 sm:hidden z-[190]" onClick={closeAllMenus} />
            <div className="fixed left-3 right-3 top-28 sm:top-full sm:absolute sm:left-auto sm:right-0 sm:mt-1 sm:w-64 max-h-[75vh] sm:max-h-96 bg-white border border-gray-200 rounded-xl shadow-2xl z-[200] overflow-hidden flex flex-col">
              <div className="p-3 border-b border-gray-100 flex justify-between items-center bg-gray-50/50">
                <span className="text-sm font-semibold text-gray-700">Select City</span>
                <span className="text-xs text-[#3D2616] cursor-pointer" onClick={clearCity}>Clear</span>
              </div>
              <div className="p-2 max-h-64 overflow-y-auto space-y-1">
                {uniqueCities.length === 0 && (
                  <div className="text-xs text-gray-500 p-2 text-center">No cities found</div>
                )}
                {uniqueCities.map(c => (
                  <label key={c} className="flex items-center text-[14.5px] text-gray-700 cursor-pointer hover:bg-gray-50 px-2 py-1.5 rounded">
                    <input 
                      type="checkbox" 
                      checked={selectedCity.includes(c)}
                      onChange={() => toggleCity(c)}
                      className="w-3.5 h-3.5 mr-3 border-gray-300 rounded text-[#3D2616] focus:ring-[#3D2616]" 
                    /> 
                    {c}
                  </label>
                ))}
              </div>
              <div className="p-3 border-t border-gray-100">
                <button onClick={applyCity} className="w-full bg-[#3D2616] hover:bg-purple-800 text-white text-xs font-bold py-2 rounded-lg transition-colors">
                  Apply
                </button>
              </div>
            </div>
          </>
        )}
      </div>

      {/* Creation Date Filter */}
      <div className="relative shrink-0">
        <button 
          type="button"
          onClick={() => toggleMenu("date")}
          className={`flex items-center text-xs font-medium border rounded px-2.5 sm:px-3 py-1.5 transition-colors whitespace-nowrap shrink-0 ${
            (startDate || endDate)
              ? 'bg-purple-50 text-[#3D2616] border-purple-200' 
              : 'text-gray-600 border-gray-200 hover:bg-gray-50'
          }`}
        >
          Captured Date <ChevronDown className="w-3 h-3 ml-1.5" />
        </button>
        {dateMenuOpen && (
          <>
            <div className="fixed inset-0 bg-black/20 sm:hidden z-[190]" onClick={closeAllMenus} />
            <div className="fixed left-3 right-3 top-28 sm:top-full sm:absolute sm:left-auto sm:right-0 sm:mt-1 sm:w-64 max-h-[75vh] sm:max-h-96 bg-white border border-gray-200 rounded-xl shadow-2xl z-[200] overflow-hidden flex flex-col">
              <div className="p-3 border-b border-gray-100 flex justify-between items-center bg-gray-50/50">
                <span className="text-sm font-semibold text-gray-700">Date Range</span>
                <span className="text-xs text-[#3D2616] cursor-pointer" onClick={clearDateRange}>Clear</span>
              </div>
              <div className="p-3 space-y-3">
                <div>
                  <label className="text-[12.5px] font-semibold text-gray-500 uppercase tracking-wide mb-1 block">Start Date</label>
                  <input 
                    type="date" 
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    className="w-full text-sm border border-gray-300 rounded px-2 py-1.5 focus:outline-none focus:border-[#3D2616] text-gray-700"
                  />
                </div>
                <div>
                  <label className="text-[12.5px] font-semibold text-gray-500 uppercase tracking-wide mb-1 block">End Date</label>
                  <input 
                    type="date" 
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    className="w-full text-sm border border-gray-300 rounded px-2 py-1.5 focus:outline-none focus:border-[#3D2616] text-gray-700"
                  />
                </div>
              </div>
              <div className="p-3 border-t border-gray-100">
                <button onClick={applyDateRange} className="w-full bg-[#3D2616] hover:bg-purple-800 text-white text-xs font-bold py-2 rounded-lg transition-colors">
                  Apply Date Filter
                </button>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
