"use client";

import { useState } from "react";
import { updateEscalationEmails, updateCustomFieldLabels, updateCustomTags, updateRequireGps, toggleGlobalSoundMuted, MetaFormsSettingsPayload } from "@/app/actions/settingsActions";
import { Loader2, Mail, FileText, Plus, Trash2, Tag, Volume2, VolumeX, MapPin } from "lucide-react";
import { AlertNotificationManager } from "@/lib/alertNotifier";
import MetaFormsSettingsSection from "./MetaFormsSettingsSection";

export default function SettingsClient({ 
  initialEmails, 
  initialLabels, 
  initialTags, 
  initialRequireGps,
  initialSoundMuted = false,
  initialMetaForms,
}: { 
  initialEmails: string; 
  initialLabels: Record<string, string>; 
  initialTags?: any[]; 
  initialRequireGps?: boolean;
  initialSoundMuted?: boolean;
  initialMetaForms?: MetaFormsSettingsPayload;
}) {
  const [emails, setEmails] = useState(initialEmails);
  const [labels, setLabels] = useState(initialLabels);
  const [tags, setTags] = useState<any[]>(initialTags || []);
  const [requireGps, setRequireGps] = useState(initialRequireGps || false);
  const [savingGps, setSavingGps] = useState(false);

  const [soundMuted, setSoundMuted] = useState(initialSoundMuted);
  const [savingSound, setSavingSound] = useState(false);
  
  const [loadingEmails, setLoadingEmails] = useState(false);
  const [savedEmails, setSavedEmails] = useState(false);

  const [loadingLabels, setLoadingLabels] = useState(false);
  const [savedLabels, setSavedLabels] = useState(false);

  const [loadingTags, setLoadingTags] = useState(false);
  const [savedTags, setSavedTags] = useState(false);

  const [newKey, setNewKey] = useState("");
  const [newVal, setNewVal] = useState("");

  const [newTagName, setNewTagName] = useState("");
  const [newTagColor, setNewTagColor] = useState("#3D2616");

  const handleSaveEmails = async () => {
    setLoadingEmails(true);
    setSavedEmails(false);
    await updateEscalationEmails(emails);
    setLoadingEmails(false);
    setSavedEmails(true);
    setTimeout(() => setSavedEmails(false), 3000);
  };

  const handleSaveLabels = async () => {
    setLoadingLabels(true);
    setSavedLabels(false);
    await updateCustomFieldLabels(labels);
    setLoadingLabels(false);
    setSavedLabels(true);
    setTimeout(() => setSavedLabels(false), 3000);
  };

  const handleToggleSound = async () => {
    setSavingSound(true);
    const nextState = !soundMuted;
    setSoundMuted(nextState);
    AlertNotificationManager.setGlobalMuted(nextState);

    try {
      const res = await toggleGlobalSoundMuted();
      setSoundMuted(res.muted);
      AlertNotificationManager.setGlobalMuted(res.muted);
      window.dispatchEvent(
        new CustomEvent("crm_global_sound_changed", { detail: { muted: res.muted } })
      );
    } catch (err: any) {
      setSoundMuted(!nextState);
      AlertNotificationManager.setGlobalMuted(!nextState);
      alert(err.message || "Failed to update sound setting");
    } finally {
      setSavingSound(false);
    }
  };

  const handleToggleGps = async () => {
    setSavingGps(true);
    try {
      await updateRequireGps(!requireGps);
      setRequireGps(!requireGps);
    } catch (err) {
      alert("Failed to update GPS setting");
    } finally {
      setSavingGps(false);
    }
  };

  const handleSaveTags = async () => {
    setLoadingTags(true);
    setSavedTags(false);
    await updateCustomTags(tags);
    setLoadingTags(false);
    setSavedTags(true);
    setTimeout(() => setSavedTags(false), 3000);
  };

  const addLabel = () => {
    if (!newKey.trim()) return;
    setLabels(prev => ({ ...prev, [newKey.trim()]: newVal.trim() }));
    setNewKey("");
    setNewVal("");
  };

  const removeLabel = (key: string) => {
    setLabels(prev => {
      const next = { ...prev };
      delete next[key];
      return next;
    });
  };

  const addTag = () => {
    if (!newTagName.trim()) return;
    setTags(prev => [...prev, { name: newTagName.trim(), color: newTagColor }]);
    setNewTagName("");
  };

  const removeTag = (idx: number) => {
    setTags(prev => prev.filter((_, i) => i !== idx));
  };

  return (
    <div className="space-y-6">
      {initialMetaForms && <MetaFormsSettingsSection initialData={initialMetaForms} />}

      {/* Global Audio Override */}
      <div className="st-card p-6">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-start gap-3.5 min-w-0">
            <div className={`w-10 h-10 rounded-lgctl flex items-center justify-center shrink-0 border ${
              soundMuted
                ? "bg-[var(--st-danger-bg)] text-[var(--st-danger)] border-[#B3261E]/20"
                : "bg-[var(--st-stone)] text-[var(--st-walnut)] border-[var(--st-line)]"
            }`}>
              {soundMuted ? <VolumeX className="w-5 h-5" strokeWidth={1.6} /> : <Volume2 className="w-5 h-5" strokeWidth={1.6} />}
            </div>
            <div className="min-w-0">
              <h2 className="text-[17px] font-bold text-[var(--st-ink)] flex items-center flex-wrap gap-2">
                Global CRM sound override
                {soundMuted && (
                  <span className="text-[12.5px] font-semibold px-2 py-0.5 rounded-chip bg-[var(--st-danger-bg)] text-[var(--st-danger)]">
                    Muted all users
                  </span>
                )}
              </h2>
              <p className="text-[15.5px] text-[var(--st-ink-2)] mt-0.5">
                {soundMuted
                  ? "All alert chimes, ringers, and notification sounds are muted for every user across the CRM."
                  : "CRM alert sounds, incoming lead chimes, and reminders are active for all users."}
              </p>
            </div>
          </div>
          <button 
            type="button"
            onClick={handleToggleSound}
            disabled={savingSound}
            aria-pressed={soundMuted}
            className={`relative inline-flex h-7 w-12 items-center rounded-full transition-colors cursor-pointer shrink-0 border ${
              soundMuted
                ? "bg-[var(--st-danger)] border-[var(--st-danger)]"
                : "bg-[var(--st-stone)] border-[var(--st-line-strong)]"
            }`}
            title={soundMuted ? "Click to unmute CRM sounds for all users" : "Click to mute CRM sounds globally for all users"}
          >
            <span className={`inline-block h-5 w-5 transform rounded-full transition-transform ${
              soundMuted ? "translate-x-6 bg-white" : "translate-x-1 bg-[var(--st-walnut)]"
            }`} />
          </button>
        </div>
      </div>
      
      {/* GPS Settings */}
      <div className="st-card p-6">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-start gap-3.5 min-w-0">
            <div className="w-10 h-10 rounded-lgctl bg-[var(--st-stone)] border border-[var(--st-line)] flex items-center justify-center text-[var(--st-walnut)] shrink-0">
              <MapPin className="w-5 h-5" strokeWidth={1.6} />
            </div>
            <div className="min-w-0">
              <h2 className="text-[17px] font-bold text-[var(--st-ink)]">Require GPS for site visits</h2>
              <p className="text-[15.5px] text-[var(--st-ink-2)] mt-0.5">
                Site visitors must have their GPS location recorded when verifying OTPs.
              </p>
            </div>
          </div>
          <button 
            type="button"
            onClick={handleToggleGps}
            disabled={savingGps}
            aria-pressed={requireGps}
            className={`relative inline-flex h-7 w-12 items-center rounded-full transition-colors cursor-pointer shrink-0 border ${
              requireGps
                ? "bg-[var(--st-walnut)] border-[var(--st-walnut)]"
                : "bg-[var(--st-stone)] border-[var(--st-line-strong)]"
            }`}
          >
            <span className={`inline-block h-5 w-5 transform rounded-full transition-transform ${
              requireGps ? "translate-x-6 bg-[var(--st-paper)]" : "translate-x-1 bg-[var(--st-ink-2)]"
            }`} />
          </button>
        </div>
      </div>

      {/* Escalation Emails Section */}
      <div className="st-card p-6">
        <div className="flex items-start space-x-3.5 mb-5">
          <div className="w-10 h-10 bg-[var(--st-stone)] border border-[var(--st-line)] rounded-lgctl flex items-center justify-center text-[var(--st-walnut)] shrink-0">
            <Mail className="w-5 h-5" strokeWidth={1.6} />
          </div>
          <div>
            <h2 className="text-[17px] font-bold text-[var(--st-ink)]">Escalation email alerts</h2>
            <p className="text-[15.5px] text-[var(--st-ink-2)] mt-0.5">Emails to notify when a lead is ignored for 20 minutes.</p>
          </div>
        </div>

        <div>
          <label className="block text-[14.5px] font-semibold text-[var(--st-ink)] mb-1">
            Recipient email addresses
          </label>
          <p className="text-[13.5px] text-[var(--st-ink-2)] mb-2.5">Separate multiple emails with commas.</p>
          <input 
            type="text" 
            value={emails}
            onChange={(e) => setEmails(e.target.value)}
            placeholder="admin@stelar.in, manager@stelar.in"
            className="w-full h-12 bg-[var(--st-field)] border-[1.5px] border-[var(--st-line-strong)] text-[var(--st-ink)] text-[15.5px] rounded-mdctl px-3.5 focus:outline-none focus:border-[var(--st-walnut)] focus:ring-4 focus:ring-[#3D2616]/10 transition-colors mb-4"
          />

          <div className="pt-3 border-t border-[var(--st-line)] flex items-center gap-4">
            <button
              type="button"
              onClick={handleSaveEmails}
              disabled={loadingEmails}
              aria-busy={loadingEmails}
              className="ub"
            >
              {loadingEmails ? (
                <span className="inline-flex items-center gap-2">
                  <Loader2 className="w-4 h-4 animate-spin" /> Saving...
                </span>
              ) : savedEmails ? "Settings saved" : "Save escalation emails"}
            </button>
            {savedEmails && (
              <span className="text-[14.5px] font-semibold text-[var(--st-success)]">Updated successfully.</span>
            )}
          </div>
        </div>
      </div>

      {/* Tags Settings Section */}
      <div className="st-card p-6">
        <div className="flex items-start space-x-3.5 mb-5">
          <div className="w-10 h-10 bg-[var(--st-stone)] border border-[var(--st-line)] rounded-lgctl flex items-center justify-center text-[var(--st-walnut)] shrink-0">
            <Tag className="w-5 h-5" strokeWidth={1.6} />
          </div>
          <div>
            <h2 className="text-[17px] font-bold text-[var(--st-ink)]">Custom tags mapping</h2>
            <p className="text-[15.5px] text-[var(--st-ink-2)] mt-0.5">Create color-coded tags that team members can apply to leads.</p>
          </div>
        </div>

        <div className="space-y-3">
          {tags.map((tag, idx) => (
            <div key={idx} className="flex items-center gap-3">
              <input 
                type="text" 
                value={tag.name}
                disabled
                className="flex-1 max-w-xs h-11 bg-[var(--st-stone)] border-[1.5px] border-[var(--st-line)] text-[var(--st-ink)] text-[15.5px] rounded-mdctl px-3.5 cursor-not-allowed font-medium"
              />
              <input 
                type="color" 
                value={tag.color}
                disabled
                className="w-11 h-11 rounded-mdctl cursor-not-allowed border border-[var(--st-line)] p-0.5 bg-[var(--st-field)]"
              />
              <button 
                type="button"
                onClick={() => removeTag(idx)}
                className="w-11 h-11 flex items-center justify-center text-[var(--st-ink-2)] hover:text-[var(--st-danger)] hover:bg-[var(--st-danger-bg)] rounded-mdctl transition-colors"
                aria-label={`Remove ${tag.name}`}
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))}

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <input 
              type="text" 
              value={newTagName}
              onChange={e => setNewTagName(e.target.value)}
              placeholder="Tag name (e.g. VIP client)"
              className="flex-1 min-w-[200px] max-w-xs h-11 bg-[var(--st-field)] border-[1.5px] border-[var(--st-line-strong)] text-[var(--st-ink)] text-[15.5px] rounded-mdctl px-3.5 focus:outline-none focus:border-[var(--st-walnut)] focus:ring-4 focus:ring-[#3D2616]/10"
            />
            <input 
              type="color" 
              value={newTagColor}
              onChange={e => setNewTagColor(e.target.value)}
              className="w-11 h-11 rounded-mdctl cursor-pointer border-[1.5px] border-[var(--st-line-strong)] p-0.5 bg-[var(--st-field)]"
            />
            <button 
              type="button"
              onClick={addTag}
              disabled={!newTagName.trim()}
              className="ub sec text-[15.5px]"
            >
              <Plus className="w-4 h-4 mr-1" /> Add tag
            </button>
          </div>

          <div className="pt-4 mt-4 border-t border-[var(--st-line)] flex items-center gap-4">
            <button
              type="button"
              onClick={handleSaveTags}
              disabled={loadingTags}
              aria-busy={loadingTags}
              className="ub"
            >
              {loadingTags ? (
                <span className="inline-flex items-center gap-2">
                  <Loader2 className="w-4 h-4 animate-spin" /> Saving...
                </span>
              ) : savedTags ? "Tags saved" : "Save tags"}
            </button>
            {savedTags && (
              <span className="text-[14.5px] font-semibold text-[var(--st-success)]">Updated successfully.</span>
            )}
          </div>
        </div>
      </div>

      {/* Dynamic Fields Section */}
      <div className="st-card p-6">
        <div className="flex items-start space-x-3.5 mb-5">
          <div className="w-10 h-10 bg-[var(--st-stone)] border border-[var(--st-line)] rounded-lgctl flex items-center justify-center text-[var(--st-walnut)] shrink-0">
            <FileText className="w-5 h-5" strokeWidth={1.6} />
          </div>
          <div>
            <h2 className="text-[17px] font-bold text-[var(--st-ink)]">Dynamic columns mapping</h2>
            <p className="text-[15.5px] text-[var(--st-ink-2)] mt-0.5">Rename raw field keys from Meta into clean table headers.</p>
          </div>
        </div>

        <div className="space-y-3">
          {Object.entries(labels).map(([key, val]) => (
            <div key={key} className="flex items-center gap-3">
              <input 
                type="text" 
                value={key}
                disabled
                className="w-1/3 h-11 bg-[var(--st-stone)] border-[1.5px] border-[var(--st-line)] text-[var(--st-ink-2)] text-[14.5px] rounded-mdctl px-3.5 cursor-not-allowed font-mono"
              />
              <span className="text-[var(--st-ink-2)]">→</span>
              <input 
                type="text" 
                value={val}
                onChange={e => setLabels(prev => ({ ...prev, [key]: e.target.value }))}
                className="flex-1 h-11 bg-[var(--st-field)] border-[1.5px] border-[var(--st-line-strong)] text-[var(--st-ink)] text-[15.5px] rounded-mdctl px-3.5 focus:outline-none focus:border-[var(--st-walnut)] focus:ring-4 focus:ring-[#3D2616]/10"
              />
              <button 
                type="button"
                onClick={() => removeLabel(key)}
                className="w-11 h-11 flex items-center justify-center text-[var(--st-ink-2)] hover:text-[var(--st-danger)] hover:bg-[var(--st-danger-bg)] rounded-mdctl transition-colors"
                aria-label={`Remove ${key}`}
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))}

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <input 
              type="text" 
              value={newKey}
              onChange={e => setNewKey(e.target.value)}
              placeholder="Raw key (e.g. ad_id)"
              className="w-full sm:w-1/3 h-11 bg-[var(--st-field)] border-[1.5px] border-[var(--st-line-strong)] text-[var(--st-ink)] text-[15.5px] rounded-mdctl px-3.5 focus:outline-none focus:border-[var(--st-walnut)] focus:ring-4 focus:ring-[#3D2616]/10"
            />
            <span className="hidden sm:inline text-[var(--st-ink-2)]">→</span>
            <input 
              type="text" 
              value={newVal}
              onChange={e => setNewVal(e.target.value)}
              placeholder="Display name (e.g. Ad ID)"
              className="flex-1 h-11 bg-[var(--st-field)] border-[1.5px] border-[var(--st-line-strong)] text-[var(--st-ink)] text-[15.5px] rounded-mdctl px-3.5 focus:outline-none focus:border-[var(--st-walnut)] focus:ring-4 focus:ring-[#3D2616]/10"
            />
            <button 
              type="button"
              onClick={addLabel}
              disabled={!newKey.trim()}
              className="ub sec text-[15.5px]"
            >
              <Plus className="w-4 h-4 mr-1" /> Add column
            </button>
          </div>

          <div className="pt-4 mt-4 border-t border-[var(--st-line)] flex items-center gap-4">
            <button
              type="button"
              onClick={handleSaveLabels}
              disabled={loadingLabels}
              aria-busy={loadingLabels}
              className="ub"
            >
              {loadingLabels ? (
                <span className="inline-flex items-center gap-2">
                  <Loader2 className="w-4 h-4 animate-spin" /> Saving...
                </span>
              ) : savedLabels ? "Mapping saved" : "Save mapping"}
            </button>
            {savedLabels && (
              <span className="text-[14.5px] font-semibold text-[var(--st-success)]">Updated successfully.</span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
