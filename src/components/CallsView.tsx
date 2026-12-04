"use client";

import React, { useState } from "react";
import Link from "next/link";
import { RefreshCw, Search, Filter, AtSign, ChevronRight, Star, PhoneCall, Phone, Mail, MapPin, User, Calendar } from "lucide-react";
import { format, formatDistanceToNow } from "date-fns";
import { triggerSmartCall } from "@/components/SmartCallManager";
import SearchBar from "@/components/SearchBar";
import { updateCallNote } from "@/app/actions/callActions";

export default function CallsView({ leads }: { leads: any[] }) {
  const [isMounted, setIsMounted] = React.useState(false);
  React.useEffect(() => setIsMounted(true), []);

  const [selectedLeadId, setSelectedLeadId] = useState<string | null>(leads.length > 0 ? leads[0].id : null);
  const [showMobileDetail, setShowMobileDetail] = useState(false);

  const selectedLead = leads.find(l => l.id === selectedLeadId);

  return (
    <div className="flex flex-col flex-1 overflow-hidden h-full bg-[var(--st-paper)]">
      {/* Sub-header Toolbar: Responsive and hides on mobile when drilldown into lead */}
      <div className={`${showMobileDetail ? "hidden md:flex" : "flex"} flex-col sm:flex-row h-auto sm:h-14 px-3 sm:px-4 md:px-6 py-2.5 sm:py-0 border-b border-[var(--st-line)] sm:items-center shrink-0 justify-between gap-2.5 sm:gap-3 bg-[var(--st-field)]`}>
        <div className="flex items-center justify-between w-full sm:w-auto space-x-3">
          <h1 className="text-[17px] sm:text-[18px] font-bold text-[var(--st-ink)] flex items-center whitespace-nowrap tracking-[-0.01em]">
            My calls <RefreshCw className="w-4 h-4 ml-2.5 text-[var(--st-walnut)] cursor-pointer hover:rotate-180 transition-transform duration-500" onClick={() => window.location.reload()} />
          </h1>
          <button
            type="button"
            onClick={() => {
              if (typeof window !== "undefined") {
                window.dispatchEvent(new CustomEvent("crm_manual_sync_calls"));
              }
            }}
            className="flex items-center space-x-1.5 px-3 h-9 text-[13.5px] font-semibold text-[var(--st-walnut)] bg-[var(--st-stone)] border border-[var(--st-line-strong)] rounded-smctl hover:border-[var(--st-walnut)] transition-colors cursor-pointer"
            title="Scan and sync recent calls and recordings from phone storage (past 48 hours)"
          >
            <RefreshCw className="w-3.5 h-3.5 text-[var(--st-walnut)]" />
            <span>Sync from phone</span>
          </button>
          <div className="flex items-center space-x-2 sm:hidden">
            <button className="flex items-center px-2.5 h-9 text-[var(--st-ink)] bg-[var(--st-paper)] border border-[var(--st-line-strong)] rounded-smctl text-[13.5px] hover:border-[var(--st-walnut)] transition-colors">
              <Filter className="w-3.5 h-3.5 mr-1" /> Filters
            </button>
          </div>
        </div>
        
        <div className="w-full sm:flex-1 sm:max-w-md">
           <SearchBar placeholder="Search callers by name or phone..." />
        </div>

        <div className="hidden sm:flex items-center space-x-2">
          <button className="flex items-center px-3 h-9 text-[var(--st-ink)] bg-[var(--st-paper)] border border-[var(--st-line-strong)] rounded-smctl text-[14.5px] font-medium hover:border-[var(--st-walnut)] transition-colors">
            <Filter className="w-3.5 h-3.5 mr-1.5" /> Filters
          </button>
        </div>
      </div>

      {/* Main Split View */}
      <div className="flex flex-col md:flex-row flex-1 overflow-hidden h-full">
        {/* Left Panel: Calls List */}
        <div className={`${showMobileDetail ? "hidden md:flex" : "flex"} w-full md:w-[380px] border-r-[1.5px] border-[var(--st-line)] flex-col bg-[var(--st-field)] shrink-0 h-full overflow-y-auto`}>
        {leads.map((lead, i) => {
          const isSelected = selectedLeadId === lead.id;
          return (
            <div 
              key={lead.id} 
              onClick={() => { setSelectedLeadId(lead.id); setShowMobileDetail(true); }}
              className={`p-4 border-b border-[var(--st-line)] cursor-pointer transition-colors ${isSelected ? 'bg-[var(--st-stone)] border-l-[3px] border-l-[var(--st-walnut)]' : 'hover:bg-[var(--st-paper)]'}`}
            >
              <div className="flex justify-between items-start mb-1">
                <div className={`text-[16px] font-bold truncate pr-2 ${isSelected ? 'text-[var(--st-walnut)]' : 'text-[var(--st-ink)]'}`}>
                  {lead.name}
                </div>
                <div className="flex items-center shrink-0 space-x-2">
                  {lead.phone && (
                    <button 
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        triggerSmartCall(lead.id, lead.name, lead.phone);
                      }}
                      className="w-8 h-8 bg-[var(--st-walnut)] hover:bg-[var(--st-walnut-hover)] text-[var(--st-paper)] rounded-full flex items-center justify-center transition-colors"
                      title="Smart Call"
                    >
                      <Phone className="w-3.5 h-3.5" />
                    </button>
                  )}
                  <div className="flex items-center text-[var(--st-ink-2)] text-[12.5px] font-medium shrink-0 ml-1">
                    <div className="w-6 h-6 rounded-full bg-[var(--st-stone)] border border-[var(--st-line)] text-[var(--st-walnut)] flex items-center justify-center text-[11.5px] font-bold mr-1">
                      {lead.assignedTo?.name ? lead.assignedTo.name.substring(0,2).toUpperCase() : 'UN'}
                    </div>
                    <ChevronRight className="w-4 h-4 hidden md:block" />
                  </div>
                </div>
              </div>
              
              <div className="text-[13.5px] text-[var(--st-ink-2)] font-medium mb-2 tabular-nums">{lead.phone}</div>
              
              <div className="flex items-center space-x-2 mb-2">
                <span className="px-2 py-0.5 rounded-chip text-[12.5px] font-semibold bg-[var(--st-paper)] border border-[var(--st-line)] text-[var(--st-ink)]">
                  {lead.status || "Fresh"}
                </span>
              </div>
              
              <div className="flex items-center text-[12.5px] tabular-nums">
                <PhoneCall className={`w-3 h-3 mr-1 ${lead.calls?.length > 0 ? 'text-[var(--st-success)]' : 'text-[var(--st-ink-2)]'}`} />
                <span className={`font-semibold mr-1 ${lead.calls?.length > 0 ? 'text-[var(--st-success)]' : 'text-[var(--st-ink-2)]'}`}>
                  {lead.calls?.length || 0} calls
                </span>
                <span className="text-[var(--st-ink-2)] ml-auto">
                  {lead.createdAt ? formatDistanceToNow(new Date(lead.createdAt), { addSuffix: true }) : ''}
                </span>
              </div>
            </div>
          );
        })}
        {leads.length === 0 && (
          <div className="p-8 text-center text-[var(--st-ink-2)] text-[15.5px]">No leads found.</div>
        )}
      </div>

      {/* Right Panel: Detail View */}
      <div className={`${showMobileDetail ? "flex flex-col" : "hidden md:flex"} flex-1 bg-[var(--st-paper)] overflow-y-auto p-4 md:p-8`}>
        {selectedLead ? (
          <div className="max-w-3xl mx-auto w-full">
            
            {/* Header Card */}
            <div className="st-card p-6 mb-6">
              {/* Mobile Back Button */}
              <button onClick={() => setShowMobileDetail(false)} className="md:hidden ub sec mb-4">
                <ChevronRight className="w-4 h-4 mr-1 rotate-180" /> Back to leads
              </button>
              <div className="flex flex-col sm:flex-row sm:justify-between items-start sm:items-center gap-4 mb-6">
                <div>
                  <h2 className="text-[22px] font-bold text-[var(--st-ink)] mb-1.5 tracking-[-0.01em]">{selectedLead.name}</h2>
                  <div className="text-[13.5px] font-semibold text-[var(--st-paper)] bg-[var(--st-walnut)] inline-flex px-2.5 py-0.5 rounded-chip">
                    {selectedLead.status || "Fresh"}
                  </div>
                </div>
                <div className="flex items-center gap-4 w-full sm:w-auto">
                  {selectedLead.phone && (
                    <>
                      <Link
                        href={`/whatsapp?leadId=${selectedLead.id}`}
                        className="ub sec"
                        title="Chat on WhatsApp"
                      >
                        WhatsApp
                      </Link>
                      <button
                        type="button"
                        onClick={() => {
                          if (selectedLead?.phone) {
                            triggerSmartCall(selectedLead.id, selectedLead.name, selectedLead.phone);
                          }
                        }}
                        className="ub"
                      >
                        Call now
                      </button>
                    </>
                  )}
                </div>
              </div>
              
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-y-4 gap-x-8 text-sm break-all sm:break-normal">
                <div className="flex items-center text-gray-600">
                  <Phone className="w-4 h-4 mr-3 text-gray-400" />
                  <span className="font-medium text-gray-800">{selectedLead.phone}</span>
                </div>
                <div className="flex items-center text-gray-600">
                  <Mail className="w-4 h-4 mr-3 text-gray-400" />
                  <span>{selectedLead.email || 'No email provided'}</span>
                </div>
                <div className="flex items-center text-gray-600">
                  <MapPin className="w-4 h-4 mr-3 text-gray-400" />
                  <span>{selectedLead.city || 'Unknown Location'}</span>
                </div>
                <div className="flex items-center text-gray-600">
                  <User className="w-4 h-4 mr-3 text-gray-400" />
                  <span>Assigned to: <strong className="text-gray-800">{selectedLead.assignedTo?.name || 'Unassigned'}</strong></span>
                </div>
                <div className="flex items-center text-gray-600">
                  <Calendar className="w-4 h-4 mr-3 text-gray-400" />
                  <span>Added: {selectedLead.createdAt ? new Date(selectedLead.createdAt).toLocaleDateString('en-GB') : ''}</span>
                </div>
                <div className="flex items-center text-gray-600">
                  <span className="font-bold mr-2 text-gray-400">Budget:</span>
                  <span>{selectedLead.budget || 'Not specified'}</span>
                </div>
                <div className="flex items-center text-gray-600">
                  <span className="font-bold mr-2 text-gray-400">Source:</span>
                  <span className="uppercase text-xs font-bold tracking-wider">{selectedLead.source}</span>
                </div>
              </div>
            </div>

            {/* Call History Card */}
            <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
              <h3 className="text-lg font-bold text-gray-800 mb-4 border-b border-gray-100 pb-2">Call History</h3>
              
              {(!selectedLead.calls || selectedLead.calls.length === 0) ? (
                <div className="text-center text-gray-500 py-6 text-sm">
                  No call logs available for this lead.
                </div>
              ) : (
                <div className="space-y-4">
                  {selectedLead.calls.map((call: any, index: number) => (
                    <CallLogItem key={call.id || index} call={call} />
                  ))}
                </div>
              )}
            </div>

          </div>
        ) : (
          <div className="text-center text-gray-400 mt-20">
            <User className="w-16 h-16 mx-auto mb-4 opacity-20" />
            <p>Select a lead from the left to view details</p>
          </div>
        )}
      </div>
    </div>
  </div>
);
}

function CallLogItem({ call }: { call: any }) {
  const [isMounted, setIsMounted] = React.useState(false);
  React.useEffect(() => setIsMounted(true), []);
  const [isEditing, setIsEditing] = useState(false);
  const [noteText, setNoteText] = useState(call.notes || "");
  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    setSaving(true);
    await updateCallNote(call.id, noteText);
    setSaving(false);
    setIsEditing(false);
  };

  return (
    <div className="flex flex-col bg-gray-50 p-4 rounded-lg border border-gray-100">
      <div className="flex justify-between items-center mb-2">
        <span className="font-bold text-gray-800 text-sm" suppressHydrationWarning>
          {isMounted ? format(new Date(call.createdAt), 'dd MMM yyyy, hh:mm aa') : ''}
        </span>
        <div className="flex items-center space-x-2">
          {call.recordingUrl && (
            <span className="text-[12.5px] font-bold px-2 py-0.5 bg-indigo-100 text-indigo-800 rounded flex items-center">
              🎙️ Recording
            </span>
          )}
          <span className="text-xs font-bold px-2 py-1 bg-green-100 text-green-800 rounded">
            {call.duration} seconds
          </span>
        </div>
      </div>
      
      {(!isEditing && call.notes) && (
        <p className="text-sm text-gray-600 mb-2 whitespace-pre-wrap">{call.notes}</p>
      )}

      {call.recordingUrl && (
        <div className="mt-2 mb-3">
           <audio controls className="w-full h-8">
             <source src={call.recordingUrl} type="audio/mpeg" />
             Your browser does not support the audio element.
           </audio>
        </div>
      )}

      {isEditing ? (
        <div className="mt-2">
          <textarea 
            value={noteText}
            onChange={(e) => setNoteText(e.target.value)}
            className="w-full border border-gray-300 rounded p-2 text-sm focus:outline-none focus:border-[#3D2616] min-h-[80px]"
            placeholder="Write a note about this call..."
          />
          <div className="flex space-x-2 mt-2">
            <button 
              onClick={handleSave} 
              disabled={saving}
              className="bg-[#3D2616] text-white text-xs font-bold px-3 py-1.5 rounded hover:bg-purple-800 disabled:opacity-50"
            >
              {saving ? "Saving..." : "Save Note"}
            </button>
            <button 
              onClick={() => { setIsEditing(false); setNoteText(call.notes || ""); }}
              className="bg-gray-200 text-gray-700 text-xs font-bold px-3 py-1.5 rounded hover:bg-gray-300"
            >
              Cancel
            </button>
          </div>
        </div>
      ) : (
        <div className="mt-1">
          <button 
            onClick={() => {
              setNoteText(call.notes || "");
              setIsEditing(true);
            }}
            className="text-xs font-semibold text-[#3D2616] hover:underline"
          >
            {call.notes ? "Edit Note" : "+ Add Note"}
          </button>
        </div>
      )}
    </div>
  );
}
