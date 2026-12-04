"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import {
  Eye,
  EyeOff,
  Loader2,
  RefreshCw,
  Search,
  Layers,
  AlertTriangle,
} from "lucide-react";
import {
  MetaFormsSettingsPayload,
  MetaFormListItem,
  syncExistingMetaLeadForms,
  updateMetaFormVisibility,
} from "@/app/actions/settingsActions";

export default function MetaFormsSettingsSection({
  initialData,
}: {
  initialData: MetaFormsSettingsPayload;
}) {
  const router = useRouter();
  const [forms, setForms] = useState<MetaFormListItem[]>(initialData.forms || []);
  const [hiddenIds, setHiddenIds] = useState<string[]>(initialData.hiddenMetaFormIds || []);
  const [hiddenNames, setHiddenNames] = useState<string[]>(initialData.hiddenMetaFormNames || []);
  const [autoHideNew, setAutoHideNew] = useState<boolean>(Boolean(initialData.autoHideNewForms));
  const [searchQuery, setSearchQuery] = useState("");

  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState("");
  const [syncing, setSyncing] = useState(false);
  const [syncMsg, setSyncMsg] = useState("");
  const [errorMsg, setErrorMsg] = useState(initialData.metaApiError || "");

  useEffect(() => {
    setForms(initialData.forms || []);
    setHiddenIds(initialData.hiddenMetaFormIds || []);
    setHiddenNames(initialData.hiddenMetaFormNames || []);
    setAutoHideNew(Boolean(initialData.autoHideNewForms));
    setErrorMsg(initialData.metaApiError || "");
  }, [initialData]);

  const isFormHidden = (form: MetaFormListItem) => {
    if (form.id && hiddenIds.includes(form.id)) return true;
    const norm = form.name.trim().toLowerCase();
    return hiddenNames.some((n) => n.trim().toLowerCase() === norm);
  };

  const toggleForm = (form: MetaFormListItem) => {
    const currentlyHidden = isFormHidden(form);
    setSavedMsg("");

    if (form.id) {
      setHiddenIds((prev) =>
        currentlyHidden ? prev.filter((id) => id !== form.id) : Array.from(new Set([...prev, form.id]))
      );
    }

    const norm = form.name.trim().toLowerCase();
    setHiddenNames((prev) => {
      if (currentlyHidden) {
        return prev.filter((n) => n.trim().toLowerCase() !== norm);
      }
      if (!form.id) {
        return Array.from(new Set([...prev, form.name.trim()]));
      }
      return prev;
    });

    setForms((prev) =>
      prev.map((f) =>
        (f.id && f.id === form.id) || (!f.id && f.name === form.name)
          ? { ...f, isHidden: !currentlyHidden }
          : f
      )
    );
  };

  const handleSave = async () => {
    setSaving(true);
    setSavedMsg("");
    setErrorMsg("");
    try {
      const res = await updateMetaFormVisibility({
        hiddenMetaFormIds: hiddenIds,
        hiddenMetaFormNames: hiddenNames,
        autoHideNewForms: autoHideNew,
      });
      if (res?.data) {
        setForms(res.data.forms || []);
        setHiddenIds(res.data.hiddenMetaFormIds || []);
        setHiddenNames(res.data.hiddenMetaFormNames || []);
        setAutoHideNew(Boolean(res.data.autoHideNewForms));
      }
      if (res?.syncError) {
        setErrorMsg(`Visibility saved, but matching existing leads hit an issue: ${res.syncError}`);
      }
      const matchedInfo =
        res?.matchedHiddenCount && res.matchedHiddenCount > 0
          ? ` (${res.matchedHiddenCount} existing lead${res.matchedHiddenCount === 1 ? "" : "s"} matched & hidden)`
          : "";
      setSavedMsg(`Form visibility saved. Hidden forms will not appear in Leads.${matchedInfo}`);
      router.refresh();
      setTimeout(() => setSavedMsg(""), 5000);
    } catch (err: any) {
      setErrorMsg(err?.message || "Failed to save form visibility settings.");
    } finally {
      setSaving(false);
    }
  };

  const handleSyncExisting = async () => {
    setSyncing(true);
    setSyncMsg("");
    setErrorMsg("");
    try {
      const res = await syncExistingMetaLeadForms();
      if (!res.success) {
        setErrorMsg(res.error || "Could not fetch Meta forms.");
      } else {
        if (res.data) {
          setForms(res.data.forms || []);
          setHiddenIds(res.data.hiddenMetaFormIds || []);
          setHiddenNames(res.data.hiddenMetaFormNames || []);
          setAutoHideNew(Boolean(res.data.autoHideNewForms));
        }
        if (res.error) setErrorMsg(res.error);
        setSyncMsg(
          `Synced ${res.formsCount} Meta form(s) and matched ${res.matchedCount} existing CRM lead(s).`
        );
        router.refresh();
      }
    } catch (err: any) {
      setErrorMsg(err?.message || "Sync failed.");
    } finally {
      setSyncing(false);
    }
  };

  const filteredForms = forms.filter((f) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.trim().toLowerCase();
    return f.name.toLowerCase().includes(q) || f.id.toLowerCase().includes(q);
  });

  const hiddenCount = forms.filter(isFormHidden).length;
  const visibleCount = forms.length - hiddenCount;

  return (
    <div id="meta-forms" className="st-card p-6">
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4 mb-5">
        <div className="flex items-start space-x-3.5">
          <div className="w-10 h-10 bg-[var(--st-stone)] border border-[var(--st-line)] rounded-lgctl flex items-center justify-center text-[var(--st-walnut)] shrink-0">
            <Layers className="w-5 h-5" strokeWidth={1.6} />
          </div>
          <div>
            <div className="flex items-center flex-wrap gap-2">
              <h2 className="text-[17px] font-bold text-[var(--st-ink)]">Meta lead forms visibility</h2>
              <span className="text-[12.5px] font-semibold px-2.5 py-0.5 rounded-chip bg-[var(--st-success-bg)] text-[var(--st-ink)] tabular-nums">
                {visibleCount} shown
              </span>
              {hiddenCount > 0 && (
                <span className="text-[12.5px] font-semibold px-2.5 py-0.5 rounded-chip bg-[var(--st-danger-bg)] text-[var(--st-ink)] tabular-nums">
                  {hiddenCount} hidden
                </span>
              )}
            </div>
            <p className="text-[15.5px] text-[var(--st-ink-2)] mt-1">
              Choose which Facebook/Meta lead forms appear in Leads. Unwanted forms are kept out of leads, calls, and alerts.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleSyncExisting}
          disabled={syncing}
          aria-busy={syncing}
          className="inline-flex items-center justify-center text-[14.5px] font-semibold bg-[var(--st-stone)] hover:bg-[#e5dfd6] text-[var(--st-walnut)] border border-[var(--st-line-strong)] px-3.5 h-10 rounded-smctl transition-colors disabled:opacity-50 shrink-0 cursor-pointer"
          title="Fetch latest Meta forms and match existing CRM leads without changing statuses or callers"
        >
          {syncing ? (
            <Loader2 className="w-3.5 h-3.5 mr-2 animate-spin" />
          ) : (
            <RefreshCw className="w-3.5 h-3.5 mr-2" />
          )}
          {syncing ? "Syncing forms..." : "Sync forms & match existing"}
        </button>
      </div>

      {errorMsg && (
        <div className="mb-4 p-3.5 rounded-lgctl bg-[var(--st-warning-bg)] border border-[#8A5A00]/25 text-[var(--st-ink)] text-[14.5px] flex items-start gap-2.5">
          <AlertTriangle className="w-4 h-4 text-[var(--st-warning)] shrink-0 mt-0.5" />
          <span>{errorMsg}</span>
        </div>
      )}

      {syncMsg && (
        <div className="mb-4 p-3.5 rounded-lgctl bg-[var(--st-success-bg)] border border-[#1F7A45]/25 text-[var(--st-ink)] text-[14.5px] font-semibold">
          {syncMsg}
        </div>
      )}

      {/* Default behavior for future forms */}
      <div className="mb-4 p-4 rounded-lgctl bg-[var(--st-paper)] border border-[var(--st-line)] flex items-center justify-between gap-4">
        <div>
          <div className="text-[15.5px] font-semibold text-[var(--st-ink)]">
            Hide brand-new Meta forms by default
          </div>
          <div className="text-[13.5px] text-[var(--st-ink-2)] mt-0.5">
            When enabled, any newly created Meta form stays hidden from Leads until enabled here.
          </div>
        </div>
        <button
          type="button"
          onClick={() => {
            setAutoHideNew((v) => !v);
            setSavedMsg("");
          }}
          aria-pressed={autoHideNew}
          className={`relative inline-flex h-7 w-12 items-center rounded-full transition-colors shrink-0 cursor-pointer border ${
            autoHideNew
              ? "bg-[var(--st-walnut)] border-[var(--st-walnut)]"
              : "bg-[var(--st-stone)] border-[var(--st-line-strong)]"
          }`}
        >
          <span
            className={`inline-block h-5 w-5 transform rounded-full transition-transform ${
              autoHideNew ? "translate-x-6 bg-[var(--st-paper)]" : "translate-x-1 bg-[var(--st-ink-2)]"
            }`}
          />
        </button>
      </div>

      {/* Search bar */}
      {forms.length > 4 && (
        <div className="relative mb-3">
          <Search className="w-4 h-4 text-[var(--st-ink-2)] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Filter forms by name or form ID..."
            className="w-full h-11 pl-10 pr-3.5 text-[15.5px] text-[var(--st-ink)] bg-[var(--st-field)] border-[1.5px] border-[var(--st-line-strong)] rounded-mdctl focus:outline-none focus:border-[var(--st-walnut)] focus:ring-4 focus:ring-[#3D2616]/10"
          />
        </div>
      )}

      {/* Forms list */}
      {filteredForms.length === 0 ? (
        <div className="py-8 px-4 text-center bg-[var(--st-paper)] border border-dashed border-[var(--st-line-strong)] rounded-lgctl text-[14.5px] text-[var(--st-ink-2)]">
          {forms.length === 0
            ? 'No Meta Lead Forms loaded yet. Click "Sync forms & match existing" above to fetch your Facebook Page forms.'
            : "No forms match your search."}
        </div>
      ) : (
        <div className="border border-[var(--st-line)] rounded-lgctl divide-y divide-[var(--st-line)] max-h-96 overflow-y-auto">
          {filteredForms.map((form) => {
            const hidden = isFormHidden(form);
            return (
              <div
                key={form.id || form.name}
                className={`p-3.5 flex items-center justify-between gap-3 transition-colors ${
                  hidden ? "bg-[var(--st-paper)]" : "bg-[var(--st-field)] hover:bg-[var(--st-paper)]"
                }`}
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span
                      className={`text-[15.5px] font-bold truncate ${
                        hidden ? "text-[var(--st-ink-2)] line-through" : "text-[var(--st-ink)]"
                      }`}
                    >
                      {form.name}
                    </span>
                    {form.status && (
                      <span
                        className={`text-[11.5px] font-semibold px-2 py-0.5 rounded-chip uppercase ${
                          form.status === "ACTIVE"
                            ? "bg-[var(--st-success-bg)] text-[var(--st-success)]"
                            : "bg-[var(--st-stone)] text-[var(--st-ink-2)]"
                        }`}
                      >
                        {form.status}
                      </span>
                    )}
                  </div>
                  <div className="text-[13.5px] text-[var(--st-ink-2)] flex items-center flex-wrap gap-x-3 gap-y-0.5 mt-0.5 tabular-nums">
                    {form.id && <span className="font-mono">ID: {form.id}</span>}
                    <span>{form.dbLeadsCount} in CRM</span>
                    {typeof form.metaLeadsCount === "number" && (
                      <span>{form.metaLeadsCount} on Meta</span>
                    )}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => toggleForm(form)}
                  className={`inline-flex items-center px-3 h-9 rounded-smctl text-[13.5px] font-semibold border transition-colors shrink-0 cursor-pointer ${
                    hidden
                      ? "bg-[var(--st-danger-bg)] text-[var(--st-danger)] border-[#B3261E]/25 hover:bg-[#f6d3d0]"
                      : "bg-[var(--st-success-bg)] text-[var(--st-success)] border-[#1F7A45]/25 hover:bg-[#d7eadf]"
                  }`}
                >
                  {hidden ? (
                    <>
                      <EyeOff className="w-3.5 h-3.5 mr-1.5" /> Hidden
                    </>
                  ) : (
                    <>
                      <Eye className="w-3.5 h-3.5 mr-1.5" /> Shown in leads
                    </>
                  )}
                </button>
              </div>
            );
          })}
        </div>
      )}

      {/* Footer Actions · Primary underline action on left, Secondary on right */}
      <div className="pt-4 mt-5 border-t border-[var(--st-line)] flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <button
            type="button"
            onClick={handleSave}
            disabled={saving}
            aria-busy={saving}
            className="ub"
          >
            {saving ? (
              <span className="inline-flex items-center gap-2">
                <Loader2 className="w-4 h-4 animate-spin" /> Saving...
              </span>
            ) : (
              "Save form visibility"
            )}
          </button>

          {savedMsg && <span className="text-[14.5px] font-semibold text-[var(--st-success)]">{savedMsg}</span>}
        </div>

        <a
          href="/leads?includeHiddenForms=true"
          className="ub sec text-[14.5px] min-h-[38px]"
        >
          View all leads incl. hidden
        </a>
      </div>
    </div>
  );
}
