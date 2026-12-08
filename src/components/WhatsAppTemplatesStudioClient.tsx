"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  MessageSquareCode,
  RefreshCw,
  Save,
  Loader2,
  Plus,
  Trash2,
  CheckCircle2,
  AlertTriangle,
  Search,
  Edit3,
  Eye,
  Send,
  ChevronDown,
  ChevronUp,
  ShieldCheck,
  ExternalLink,
  SlidersHorizontal,
  BookOpen,
  X,
  UploadCloud,
} from "lucide-react";
import {
  MetaSyncedTemplate,
  StatusTemplateRule,
  TEMPLATE_TRIGGER_STATUS_OPTIONS,
  TEMPLATE_VARIABLE_SOURCE_OPTIONS,
  TemplateVarSource,
  TemplateVariableMapping,
  WhatsAppTemplateAutomationConfig,
  extractTemplateVariables,
  normalizeTriggerStatus,
  renderTemplatePreviewText,
} from "@/lib/whatsappTemplates";
import {
  WhatsAppApiConfig,
  saveCustomWhatsAppTemplatesAction,
  saveWhatsAppTemplateRulesAction,
  sendManualWhatsAppTemplateAction,
  submitWhatsAppTemplateToMetaAction,
  syncMetaWhatsAppTemplatesAction,
} from "@/app/actions/whatsAppActions";

interface RecentLeadOption {
  id: string;
  name: string;
  phone: string;
  status: string;
}

interface WhatsAppTemplatesStudioClientProps {
  initialConfig: WhatsAppTemplateAutomationConfig;
  apiConfig: WhatsAppApiConfig;
  orgName: string;
  recentLeads: RecentLeadOption[];
}

const SAMPLE_PREVIEW_VALUES: Record<TemplateVarSource, string> = {
  lead_name: "Rahul Sharma",
  lead_phone: "+91 98765 43210",
  lead_city: "Bengaluru",
  lead_budget: "12L - 18L",
  assignee_name: "Priya Verma",
  site_visit_date: "14 Dec 2026",
  site_visit_time: "11:30 AM",
  site_visit_otp: "482910",
  quotation_stage: "Quotation shared",
  company_name: "Stelar Interiors",
  static: "",
};

function guessDefaultVarSource(token: string, statusKey: string): TemplateVarSource {
  const t = token.toLowerCase();
  const s = statusKey.toLowerCase();
  if (t.includes("otp")) return "site_visit_otp";
  if (t.includes("date")) return "site_visit_date";
  if (t.includes("time")) return "site_visit_time";
  if (t.includes("city") || t.includes("location")) return "lead_city";
  if (t.includes("phone") || t.includes("mobile")) return "lead_phone";
  if (t.includes("caller") || t.includes("agent") || t.includes("executive")) return "assignee_name";
  if (t.includes("company") || t.includes("brand")) return "company_name";
  if (t.includes("budget")) return "lead_budget";
  if (t === "1" || t.includes("name")) return "lead_name";
  if (t === "2" && s.includes("visit")) return "site_visit_date";
  if (t === "3" && s.includes("visit")) return "site_visit_time";
  return "lead_name";
}

function buildSampleMappings(
  mappings: TemplateVariableMapping[],
  orgName: string
): Record<string, string> {
  const out: Record<string, string> = {};
  for (const m of mappings) {
    if (m.source === "static") {
      out[m.token] = m.staticValue?.trim() || `[${m.token}]`;
    } else if (m.source === "company_name") {
      out[m.token] = orgName || SAMPLE_PREVIEW_VALUES.company_name;
    } else {
      out[m.token] = SAMPLE_PREVIEW_VALUES[m.source] || `[${m.token}]`;
    }
  }
  return out;
}

export default function WhatsAppTemplatesStudioClient({
  initialConfig,
  apiConfig,
  orgName,
  recentLeads,
}: WhatsAppTemplatesStudioClientProps) {
  const [activeTab, setActiveTab] = useState<"matrix" | "library">("matrix");

  const [rules, setRules] = useState<StatusTemplateRule[]>(initialConfig?.rules || []);
  const [templates, setTemplates] = useState<MetaSyncedTemplate[]>(
    initialConfig?.syncedTemplates || []
  );
  const [lastSyncedAt, setLastSyncedAt] = useState<string | undefined>(
    initialConfig?.lastSyncedAt
  );

  // Filters & expanded rows in Status Matrix
  const [statusSearch, setStatusSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"ALL" | "ENABLED" | "UNASSIGNED">("ALL");
  const [expandedRuleIds, setExpandedRuleIds] = useState<Record<string, boolean>>({});
  const [newCustomStatus, setNewCustomStatus] = useState("");

  // Async action states
  const [syncing, setSyncing] = useState(false);
  const [savingRules, setSavingRules] = useState(false);
  const [savingLibrary, setSavingLibrary] = useState(false);
  const [submittingMeta, setSubmittingMeta] = useState(false);
  const [banner, setBanner] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [wabaIdInput, setWabaIdInput] = useState<string>(apiConfig?.wabaId || "");
  const [showWabaPrompt, setShowWabaPrompt] = useState<boolean>(false);
  const autoSyncedOnMountRef = useRef(false);

  // Test Send state
  const [testLeadId, setTestLeadId] = useState<string>(recentLeads[0]?.id || "");
  const [testingRuleId, setTestingRuleId] = useState<string | null>(null);

  // Template Library editor modal/panel state
  const [librarySearch, setLibrarySearch] = useState("");
  const [editingTemplateKey, setEditingTemplateKey] = useState<string | null>(null);
  const [tmplForm, setTmplForm] = useState<{
    id?: string;
    name: string;
    language: string;
    category: "UTILITY" | "MARKETING" | "AUTHENTICATION";
    headerType: "NONE" | "TEXT" | "IMAGE" | "DOCUMENT" | "VIDEO";
    headerText: string;
    bodyText: string;
    footerText: string;
    status?: string;
    isCustomLocal?: boolean;
  } | null>(null);
  const [quickAssignTarget, setQuickAssignTarget] = useState<Record<string, string>>({});

  // Build list of known standard statuses + any custom statuses already in rules
  const builtInStatusSet = useMemo(() => {
    const s = new Set<string>();
    for (const grp of TEMPLATE_TRIGGER_STATUS_OPTIONS) {
      for (const st of grp.values) s.add(normalizeTriggerStatus(st));
    }
    return s;
  }, []);

  const customRuleStatuses = useMemo(() => {
    const extras: string[] = [];
    const seen = new Set<string>();
    for (const r of rules) {
      const norm = normalizeTriggerStatus(r.statusKey);
      if (norm && !builtInStatusSet.has(norm) && !seen.has(norm)) {
        seen.add(norm);
        extras.push(r.statusKey);
      }
    }
    return extras;
  }, [rules, builtInStatusSet]);

  const statusGroups = useMemo(() => {
    const base = [...TEMPLATE_TRIGGER_STATUS_OPTIONS];
    if (customRuleStatuses.length > 0) {
      base.push({
        group: "Custom Statuses",
        values: customRuleStatuses,
      });
    }
    return base;
  }, [customRuleStatuses]);

  const activeRuleCount = useMemo(
    () => rules.filter((r) => r.enabled && r.templateName.trim()).length,
    [rules]
  );

  // Sync from Meta WABA (auto-discovers WABA ID when omitted if token permits)
  const handleSyncFromMeta = async (explicitWabaId?: string) => {
    setSyncing(true);
    setBanner(null);
    try {
      const targetWaba = explicitWabaId !== undefined ? explicitWabaId.trim() : wabaIdInput.trim();
      const res = await syncMetaWhatsAppTemplatesAction(targetWaba || undefined);
      if (!res.success || !res.templates) {
        if (res.needsWabaId) {
          setShowWabaPrompt(true);
        }
        setBanner({
          type: "error",
          text: res.error || "Could not fetch Meta templates.",
        });
      } else {
        setTemplates(res.templates);
        setLastSyncedAt(new Date().toISOString());
        if (res.resolvedWabaId) {
          setWabaIdInput(res.resolvedWabaId);
        }
        setShowWabaPrompt(false);
        const totalMeta = res.totalCount ?? res.templates.length;
        const approved = res.approvedCount ?? 0;
        const pending = res.pendingCount ?? 0;
        setBanner({
          type: "success",
          text:
            totalMeta === 0
              ? "Connected to Meta WABA, but 0 templates were found in this WABA account. Verify WABA ID or create a template below."
              : `Synced ${totalMeta} Meta template(s) (${approved} Approved${pending > 0 ? `, ${pending} Pending Review` : ""}).`,
        });
      }
    } catch (err: any) {
      setBanner({ type: "error", text: err.message || "Failed to sync Meta templates." });
    } finally {
      setSyncing(false);
    }
  };

  // Auto-sync once on mount if API is connected and templates have never been synced
  useEffect(() => {
    if (
      !autoSyncedOnMountRef.current &&
      apiConfig?.isConnected &&
      templates.length === 0 &&
      !lastSyncedAt
    ) {
      autoSyncedOnMountRef.current = true;
      void handleSyncFromMeta();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Upsert or get primary rule for a status
  const getRulesForStatus = (statusKey: string): StatusTemplateRule[] => {
    const target = normalizeTriggerStatus(statusKey);
    return rules.filter((r) => normalizeTriggerStatus(r.statusKey) === target);
  };

  const ensureRuleForStatus = (
    statusKey: string,
    patch?: Partial<StatusTemplateRule>
  ): StatusTemplateRule => {
    const target = normalizeTriggerStatus(statusKey);
    const existing = rules.find((r) => normalizeTriggerStatus(r.statusKey) === target);
    if (existing) {
      if (patch) {
        setRules((prev) =>
          prev.map((r) => (r.id === existing.id ? { ...r, ...patch } : r))
        );
      }
      return existing;
    }

    const created: StatusTemplateRule = {
      id: `rule_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      statusKey,
      enabled: true,
      templateName: "",
      languageCode: "en",
      bodyText: "",
      headerType: "NONE",
      variableMappings: [],
      ...patch,
    };
    setRules((prev) => [...prev, created]);
    setExpandedRuleIds((prev) => ({ ...prev, [created.id]: true }));
    return created;
  };

  const updateRuleById = (ruleId: string, patch: Partial<StatusTemplateRule>) => {
    setRules((prev) => prev.map((r) => (r.id === ruleId ? { ...r, ...patch } : r)));
    setBanner(null);
  };

  const handleAssignTemplateToRule = (ruleId: string, templateKey: string, statusKey: string) => {
    if (templateKey === "__NONE__") {
      setRules((prev) => prev.filter((r) => r.id !== ruleId));
      setBanner(null);
      return;
    }
    if (templateKey === "__CUSTOM__") {
      updateRuleById(ruleId, {
        enabled: true,
        templateName: "",
      });
      setExpandedRuleIds((prev) => ({ ...prev, [ruleId]: true }));
      return;
    }

    const tmpl = templates.find((t) => `${t.name}__${t.language}` === templateKey) ||
      templates.find((t) => t.name === templateKey);
    if (!tmpl) return;

    const currentRule = rules.find((r) => r.id === ruleId);
    const existingMap = new Map((currentRule?.variableMappings || []).map((m) => [m.token, m]));
    const tokens = tmpl.variableTokens?.length
      ? tmpl.variableTokens
      : extractTemplateVariables(tmpl.bodyText || "");

    const newMappings: TemplateVariableMapping[] = tokens.map((tok) => {
      return (
        existingMap.get(tok) || {
          token: tok,
          source: guessDefaultVarSource(tok, statusKey),
        }
      );
    });

    updateRuleById(ruleId, {
      enabled: true,
      templateName: tmpl.name,
      languageCode: tmpl.language || "en",
      bodyText: tmpl.bodyText || "",
      headerType: tmpl.headerType || "NONE",
      variableMappings: newMappings,
    });
    setExpandedRuleIds((prev) => ({ ...prev, [ruleId]: true }));
  };

  const handleAssignForStatus = (statusKey: string, templateKey: string) => {
    const existing = getRulesForStatus(statusKey)[0];
    if (templateKey === "__NONE__") {
      if (existing) {
        setRules((prev) => prev.filter((r) => r.id !== existing.id));
      }
      setBanner(null);
      return;
    }

    if (!existing) {
      if (templateKey === "__CUSTOM__") {
        ensureRuleForStatus(statusKey, { enabled: true, templateName: "" });
        return;
      }
      const tmpl =
        templates.find((t) => `${t.name}__${t.language}` === templateKey) ||
        templates.find((t) => t.name === templateKey);
      if (!tmpl) return;

      const tokens = tmpl.variableTokens?.length
        ? tmpl.variableTokens
        : extractTemplateVariables(tmpl.bodyText || "");
      ensureRuleForStatus(statusKey, {
        enabled: true,
        templateName: tmpl.name,
        languageCode: tmpl.language || "en",
        bodyText: tmpl.bodyText || "",
        headerType: tmpl.headerType || "NONE",
        variableMappings: tokens.map((tok) => ({
          token: tok,
          source: guessDefaultVarSource(tok, statusKey),
        })),
      });
      return;
    }

    handleAssignTemplateToRule(existing.id, templateKey, statusKey);
  };

  const handleSyncVarsFromBody = (ruleId: string, bodyText: string, statusKey: string) => {
    const tokens = extractTemplateVariables(bodyText);
    setRules((prev) =>
      prev.map((r) => {
        if (r.id !== ruleId) return r;
        const existingMap = new Map((r.variableMappings || []).map((m) => [m.token, m]));
        const nextMappings: TemplateVariableMapping[] = tokens.map((tok) => {
          return (
            existingMap.get(tok) || {
              token: tok,
              source: guessDefaultVarSource(tok, statusKey),
            }
          );
        });
        return { ...r, bodyText, variableMappings: nextMappings };
      })
    );
    setBanner(null);
  };

  const handleRuleVarChange = (
    ruleId: string,
    tokenIndex: number,
    patch: Partial<TemplateVariableMapping>
  ) => {
    setRules((prev) =>
      prev.map((r) => {
        if (r.id !== ruleId) return r;
        const next = (r.variableMappings || []).map((m, i) =>
          i === tokenIndex ? { ...m, ...patch } : m
        );
        return { ...r, variableMappings: next };
      })
    );
    setBanner(null);
  };

  const handleAddRuleVariable = (ruleId: string) => {
    setRules((prev) =>
      prev.map((r) => {
        if (r.id !== ruleId) return r;
        const nextToken = String((r.variableMappings?.length || 0) + 1);
        return {
          ...r,
          variableMappings: [
            ...(r.variableMappings || []),
            { token: nextToken, source: "lead_name" },
          ],
        };
      })
    );
    setBanner(null);
  };

  const handleRemoveRuleVariable = (ruleId: string, tokenIndex: number) => {
    setRules((prev) =>
      prev.map((r) => {
        if (r.id !== ruleId) return r;
        return {
          ...r,
          variableMappings: (r.variableMappings || []).filter((_, i) => i !== tokenIndex),
        };
      })
    );
    setBanner(null);
  };

  const handleAddCustomStatus = () => {
    const cleaned = newCustomStatus.trim();
    if (!cleaned) return;
    ensureRuleForStatus(cleaned, { enabled: true, templateName: "" });
    setNewCustomStatus("");
    setStatusFilter("ALL");
    setStatusSearch("");
  };

  const handleAddExtraRuleForStatus = (statusKey: string) => {
    const created: StatusTemplateRule = {
      id: `rule_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      statusKey,
      enabled: true,
      templateName: "",
      languageCode: "en",
      bodyText: "",
      headerType: "NONE",
      variableMappings: [],
    };
    setRules((prev) => [...prev, created]);
    setExpandedRuleIds((prev) => ({ ...prev, [created.id]: true }));
  };

  const handleSaveAllRules = async () => {
    const invalid = rules.find((r) => r.enabled && !r.templateName.trim());
    if (invalid) {
      setBanner({
        type: "error",
        text: `Status "${invalid.statusKey}" has Auto-Push turned ON, but no template name is assigned.`,
      });
      return;
    }

    const cleanRules = rules.filter((r) => r.statusKey.trim() && r.templateName.trim());

    setSavingRules(true);
    setBanner(null);
    try {
      const res = await saveWhatsAppTemplateRulesAction(cleanRules);
      if (!res.success) {
        setBanner({ type: "error", text: res.error || "Failed to save assignments." });
      } else {
        setRules(res.config?.rules || cleanRules);
        setBanner({
          type: "success",
          text: `Saved ${res.config?.rules.length ?? cleanRules.length} status template rule(s). Enabled rules will push automatically on status transitions.`,
        });
      }
    } catch (err: any) {
      setBanner({ type: "error", text: err.message || "Error saving rules." });
    } finally {
      setSavingRules(false);
    }
  };

  const handleTestSendRule = async (rule: StatusTemplateRule) => {
    if (!testLeadId) {
      setBanner({ type: "error", text: "Select a CRM lead at the top to send a test template." });
      return;
    }
    if (!rule.templateName.trim()) {
      setBanner({ type: "error", text: "Enter a Meta template name before test-sending." });
      return;
    }

    setTestingRuleId(rule.id);
    setBanner(null);
    try {
      const res = await sendManualWhatsAppTemplateAction({
        leadId: testLeadId,
        templateName: rule.templateName,
        languageCode: rule.languageCode || "en",
        bodyText: rule.bodyText,
        headerType: rule.headerType || "NONE",
        headerMediaUrl: rule.headerMediaUrl,
        variableMappings: rule.variableMappings || [],
      });
      if (!res.success) {
        setBanner({ type: "error", text: res.error || "Test send failed." });
      } else {
        const targetLead = recentLeads.find((l) => l.id === testLeadId);
        setBanner({
          type: "success",
          text: res.metaDelivered
            ? `Template "${rule.templateName}" delivered to ${targetLead?.name || "lead"} via Meta Cloud API.`
            : `Template "${rule.templateName}" logged to WhatsApp Hub for ${targetLead?.name || "lead"} (check API status if Meta did not confirm).`,
        });
      }
    } catch (err: any) {
      setBanner({ type: "error", text: err.message || "Failed to test send template." });
    } finally {
      setTestingRuleId(null);
    }
  };

  // ==================== TEMPLATE LIBRARY CRUD ====================
  const openCreateTemplate = () => {
    setActiveTab("library");
    setEditingTemplateKey("__NEW__");
    setTmplForm({
      name: "",
      language: "en",
      category: "UTILITY",
      headerType: "NONE",
      headerText: "",
      bodyText: "Hello {{1}},\n\nThank you for contacting Stelar Interiors! Our team will reach out shortly.",
      footerText: "",
      status: "MANUAL",
      isCustomLocal: true,
    });
    setBanner(null);
  };

  const openEditTemplate = (tmpl: MetaSyncedTemplate) => {
    setActiveTab("library");
    setEditingTemplateKey(`${tmpl.name}__${tmpl.language}`);
    setTmplForm({
      id: tmpl.id,
      name: tmpl.name,
      language: tmpl.language || "en",
      category: (tmpl.category as any) || "UTILITY",
      headerType: tmpl.headerType || "NONE",
      headerText: tmpl.headerText || "",
      bodyText: tmpl.bodyText || "",
      footerText: tmpl.footerText || "",
      status: tmpl.status || "MANUAL",
      isCustomLocal: tmpl.isCustomLocal !== undefined ? tmpl.isCustomLocal : true,
    });
    setBanner(null);
  };

  const persistTemplateLibrary = async (nextList: MetaSyncedTemplate[], successText: string) => {
    setSavingLibrary(true);
    setBanner(null);
    try {
      const res = await saveCustomWhatsAppTemplatesAction(nextList);
      if (!res.success) {
        setBanner({ type: "error", text: res.error || "Failed to save template library." });
        return false;
      }
      setTemplates(res.config?.syncedTemplates || nextList);
      setBanner({ type: "success", text: successText });
      return true;
    } catch (err: any) {
      setBanner({ type: "error", text: err.message || "Failed to save template library." });
      return false;
    } finally {
      setSavingLibrary(false);
    }
  };

  const handleSaveTemplateForm = async (submitToMetaAlso: boolean) => {
    if (!tmplForm) return;
    const rawName = tmplForm.name.trim();
    if (!rawName || !tmplForm.bodyText.trim()) {
      setBanner({ type: "error", text: "Template Name and Body Text are required." });
      return;
    }

    const normalizedName = rawName.toLowerCase().replace(/\s+/g, "_");
    let metaId = tmplForm.id;
    let nextStatus = tmplForm.status || "MANUAL";
    let nextIsCustomLocal = true;

    if (submitToMetaAlso) {
      setSubmittingMeta(true);
      setBanner(null);
      try {
        const metaRes = await submitWhatsAppTemplateToMetaAction({
          name: normalizedName,
          language: tmplForm.language.trim() || "en",
          category: tmplForm.category,
          headerType: tmplForm.headerType,
          headerText: tmplForm.headerText,
          bodyText: tmplForm.bodyText,
          footerText: tmplForm.footerText,
        });
        if (!metaRes.success) {
          setBanner({ type: "error", text: metaRes.error || "Meta submission failed." });
          setSubmittingMeta(false);
          return;
        }
        metaId = metaRes.metaId || metaId;
        nextStatus = metaRes.status || "PENDING";
        nextIsCustomLocal = false;
      } catch (err: any) {
        setBanner({ type: "error", text: err.message || "Meta submission failed." });
        setSubmittingMeta(false);
        return;
      } finally {
        setSubmittingMeta(false);
      }
    }

    const updatedEntry: MetaSyncedTemplate = {
      id: metaId || `local_${Date.now()}`,
      name: normalizedName,
      language: tmplForm.language.trim() || "en",
      category: tmplForm.category,
      status: nextStatus,
      headerType: tmplForm.headerType,
      headerText: tmplForm.headerType === "TEXT" ? tmplForm.headerText.trim() : undefined,
      bodyText: tmplForm.bodyText,
      footerText: tmplForm.footerText.trim() || undefined,
      variableTokens: extractTemplateVariables(tmplForm.bodyText),
      isCustomLocal: nextIsCustomLocal,
    };

    const nextList =
      editingTemplateKey === "__NEW__"
        ? [
            updatedEntry,
            ...templates.filter(
              (t) => `${t.name}__${t.language}` !== `${updatedEntry.name}__${updatedEntry.language}`
            ),
          ]
        : templates.map((t) =>
            `${t.name}__${t.language}` === editingTemplateKey ? updatedEntry : t
          );

    const ok = await persistTemplateLibrary(
      nextList,
      submitToMetaAlso
        ? `Submitted "${updatedEntry.name}" to Meta (${nextStatus}) and saved to CRM library.`
        : `Saved template "${updatedEntry.name}" to CRM library.`
    );
    if (ok) {
      // Also update any rules referencing this template name with fresh bodyText/language
      setRules((prev) =>
        prev.map((r) =>
          r.templateName === updatedEntry.name
            ? {
                ...r,
                languageCode: updatedEntry.language,
                bodyText: updatedEntry.bodyText,
                headerType: updatedEntry.headerType || r.headerType,
              }
            : r
        )
      );
      setTmplForm(null);
      setEditingTemplateKey(null);
    }
  };

  const handleDeleteTemplate = async (tmpl: MetaSyncedTemplate) => {
    const key = `${tmpl.name}__${tmpl.language}`;
    const nextList = templates.filter((t) => `${t.name}__${t.language}` !== key);
    await persistTemplateLibrary(nextList, `Removed "${tmpl.name}" from CRM template library.`);
  };

  const handleQuickAssignFromLibrary = (tmpl: MetaSyncedTemplate) => {
    const targetStatus = quickAssignTarget[`${tmpl.name}__${tmpl.language}`] || "Fresh";
    handleAssignForStatus(targetStatus, `${tmpl.name}__${tmpl.language}`);
    setActiveTab("matrix");
    setBanner({
      type: "success",
      text: `Assigned "${tmpl.name}" to status "${targetStatus}". Review variables and click "Save Status Assignments".`,
    });
  };

  const filteredLibrary = useMemo(() => {
    const q = librarySearch.trim().toLowerCase();
    if (!q) return templates;
    return templates.filter(
      (t) =>
        t.name.toLowerCase().includes(q) ||
        t.bodyText.toLowerCase().includes(q) ||
        (t.category || "").toLowerCase().includes(q)
    );
  }, [templates, librarySearch]);

  return (
    <div className="max-w-6xl mx-auto py-6 px-4 sm:px-6 space-y-6">
      {/* Top Admin Module Header */}
      <div className="bg-white rounded-2xl border border-gray-200 shadow-xs p-5 sm:p-6">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="w-11 h-11 rounded-xl bg-indigo-50 border border-indigo-200 flex items-center justify-center text-[#4f46e5] shrink-0">
              <MessageSquareCode className="w-6 h-6" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-xl sm:text-2xl font-black text-gray-900">
                  WhatsApp Template Automation Studio
                </h1>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-indigo-100 text-[#4f46e5] text-[11px] font-bold">
                  <ShieldCheck className="w-3 h-3" />
                  Admin Only
                </span>
                <span className="px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-[11px] font-bold">
                  {activeRuleCount} Statuses Auto-Push
                </span>
                <span className="px-2 py-0.5 rounded-full bg-gray-100 text-gray-700 text-[11px] font-bold">
                  {templates.length} Templates
                </span>
              </div>
              <p className="text-xs sm:text-sm text-gray-500 mt-1">
                Decide exactly which WhatsApp template pushes on every CRM status, and manually edit template names, message bodies, media headers, and variables right inside the CRM.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => handleSyncFromMeta()}
              disabled={syncing}
              className="inline-flex items-center px-3.5 py-2 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-[#4f46e5] border border-indigo-200 text-xs font-bold transition-colors cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 mr-1.5 ${syncing ? "animate-spin" : ""}`} />
              {syncing ? "Syncing..." : "Sync from Meta"}
            </button>

            <button
              type="button"
              onClick={openCreateTemplate}
              className="inline-flex items-center px-3.5 py-2 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-800 text-xs font-bold transition-colors cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5 mr-1.5" />
              Create / Edit Template
            </button>

            <button
              type="button"
              onClick={handleSaveAllRules}
              disabled={savingRules}
              className="inline-flex items-center px-4 py-2 rounded-xl bg-[#4f46e5] hover:bg-indigo-700 text-white text-xs font-bold shadow-xs transition-colors cursor-pointer disabled:opacity-50"
            >
              {savingRules ? (
                <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" />
              ) : (
                <Save className="w-3.5 h-3.5 mr-1.5" />
              )}
              {savingRules ? "Saving..." : "Save Status Assignments"}
            </button>
          </div>
        </div>

        {/* Meta Connection & Test Target Lead Bar */}
        <div className="mt-4 pt-4 border-t border-gray-100 flex flex-col md:flex-row md:items-center justify-between gap-3 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            {apiConfig.isConnected ? (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-700 font-semibold">
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                Meta Cloud API Connected (Phone ID: {apiConfig.phoneNumberId}
                {wabaIdInput ? ` · WABA: ${wabaIdInput}` : ""})
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-50 border border-amber-200 text-amber-800 font-semibold">
                <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
                WhatsApp Cloud API not connected yet — configure credentials in{" "}
                <Link href="/whatsapp" className="underline font-bold">
                  WhatsApp Hub &rarr; Connect API
                </Link>
              </span>
            )}
            {apiConfig.isConnected && (
              <button
                type="button"
                onClick={() => setShowWabaPrompt((p) => !p)}
                className="text-[11px] font-bold text-[#4f46e5] hover:underline cursor-pointer"
              >
                {wabaIdInput ? "Change WABA ID" : "Set WABA ID"}
              </button>
            )}
            {lastSyncedAt && (
              <span className="text-[11px] text-gray-400">
                Last Meta sync: {new Date(lastSyncedAt).toLocaleString("en-IN")}
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            <span className="text-[11px] font-bold text-gray-500 shrink-0">Test Send Lead:</span>
            <select
              value={testLeadId}
              onChange={(e) => setTestLeadId(e.target.value)}
              className="px-2.5 py-1.5 rounded-lg border border-gray-200 bg-gray-50 text-xs font-medium text-gray-700 max-w-[230px]"
            >
              {recentLeads.length === 0 ? (
                <option value="">No leads available</option>
              ) : (
                recentLeads.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.name} ({l.phone})
                  </option>
                ))
              )}
            </select>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="mt-4 flex items-center gap-2 border-b border-gray-100 -mb-6 pb-3">
          <button
            type="button"
            onClick={() => setActiveTab("matrix")}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
              activeTab === "matrix"
                ? "bg-[#4f46e5] text-white shadow-xs"
                : "bg-gray-100 text-gray-600 hover:bg-gray-200"
            }`}
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            Status &rarr; Template Assignments ({activeRuleCount} Active)
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("library")}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
              activeTab === "library"
                ? "bg-[#4f46e5] text-white shadow-xs"
                : "bg-gray-100 text-gray-600 hover:bg-gray-200"
            }`}
          >
            <BookOpen className="w-3.5 h-3.5" />
            Template Library & Manual Editor ({templates.length})
          </button>

          <Link
            href="/whatsapp"
            className="ml-auto inline-flex items-center gap-1.5 text-xs font-semibold text-gray-500 hover:text-gray-900"
          >
            <span>Open WhatsApp Hub</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>

      {/* Inline WABA ID Prompt if missing or requested */}
      {showWabaPrompt && (
        <div className="bg-amber-50/90 border border-amber-200 rounded-2xl p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="text-xs font-bold text-amber-950">
              Enter your Meta WhatsApp Business Account ID (WABA ID)
            </div>
            <p className="text-[11px] text-amber-800">
              Meta keeps templates under your <strong>WABA ID</strong> (different from Phone Number ID). Find it in{" "}
              <strong>Meta Business Settings &rarr; Accounts &rarr; WhatsApp Accounts</strong> or{" "}
              <strong>WhatsApp Manager &rarr; Overview</strong>.
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <input
              type="text"
              value={wabaIdInput}
              onChange={(e) => setWabaIdInput(e.target.value)}
              placeholder="e.g. 102948572910485"
              className="px-3 py-2 text-xs bg-white border border-amber-300 rounded-xl focus:outline-none focus:border-[#4f46e5] w-48 font-mono"
            />
            <button
              type="button"
              disabled={syncing || !wabaIdInput.trim()}
              onClick={() => handleSyncFromMeta(wabaIdInput)}
              className="inline-flex items-center px-3.5 py-2 rounded-xl bg-[#4f46e5] hover:bg-indigo-700 text-white text-xs font-bold disabled:opacity-50 cursor-pointer"
            >
              {syncing ? <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5 mr-1.5" />}
              Save WABA & Sync
            </button>
          </div>
        </div>
      )}

      {/* Feedback Banner */}
      {banner && (
        <div
          className={`p-3.5 rounded-xl border text-xs font-semibold flex items-start justify-between gap-2 ${
            banner.type === "success"
              ? "bg-emerald-50 border-emerald-200 text-emerald-800"
              : "bg-amber-50 border-amber-200 text-amber-900"
          }`}
        >
          <div className="flex items-start gap-2">
            {banner.type === "success" ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
            ) : (
              <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
            )}
            <span>{banner.text}</span>
          </div>
          <button
            type="button"
            onClick={() => setBanner(null)}
            className="text-gray-400 hover:text-gray-700 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* ==================== TAB 1: STATUS-TO-TEMPLATE MATRIX ==================== */}
      {activeTab === "matrix" && (
        <div className="space-y-5">
          {/* Matrix Search / Filter / Custom Status Bar */}
          <div className="bg-white rounded-2xl border border-gray-200 p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2 flex-1">
              <div className="relative flex-1 min-w-[200px] max-w-xs">
                <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={statusSearch}
                  onChange={(e) => setStatusSearch(e.target.value)}
                  placeholder="Filter statuses (e.g. Site visit, RNR)..."
                  className="w-full pl-9 pr-3 py-2 text-xs bg-gray-50 border border-gray-200 rounded-xl focus:bg-white focus:outline-none focus:border-[#4f46e5]"
                />
              </div>

              <div className="inline-flex rounded-xl bg-gray-100 p-1 text-[11px] font-bold">
                {(["ALL", "ENABLED", "UNASSIGNED"] as const).map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => setStatusFilter(f)}
                    className={`px-2.5 py-1 rounded-lg transition-colors cursor-pointer ${
                      statusFilter === f
                        ? "bg-white text-[#4f46e5] shadow-2xs"
                        : "text-gray-500 hover:text-gray-800"
                    }`}
                  >
                    {f === "ALL" ? "All Statuses" : f === "ENABLED" ? "Push Active" : "Unassigned / Off"}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center gap-2">
              <input
                type="text"
                value={newCustomStatus}
                onChange={(e) => setNewCustomStatus(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    handleAddCustomStatus();
                  }
                }}
                placeholder="Add custom status name..."
                className="px-3 py-2 text-xs bg-gray-50 border border-gray-200 rounded-xl focus:bg-white focus:outline-none focus:border-[#4f46e5]"
              />
              <button
                type="button"
                onClick={handleAddCustomStatus}
                disabled={!newCustomStatus.trim()}
                className="inline-flex items-center px-3 py-2 rounded-xl bg-gray-900 hover:bg-black text-white text-xs font-bold disabled:opacity-40 cursor-pointer shrink-0"
              >
                <Plus className="w-3.5 h-3.5 mr-1" />
                Add Status
              </button>
            </div>
          </div>

          {/* Grouped Status Rows */}
          {statusGroups.map((group) => {
            const visibleStatuses = group.values.filter((st) => {
              if (statusSearch.trim() && !st.toLowerCase().includes(statusSearch.trim().toLowerCase())) {
                return false;
              }
              const assigned = getRulesForStatus(st);
              const hasActive = assigned.some((r) => r.enabled && r.templateName.trim());
              if (statusFilter === "ENABLED") return hasActive;
              if (statusFilter === "UNASSIGNED") return !hasActive;
              return true;
            });

            if (visibleStatuses.length === 0) return null;

            return (
              <div
                key={group.group}
                className="bg-white rounded-2xl border border-gray-200 overflow-hidden shadow-2xs"
              >
                <div className="px-5 py-3 bg-gray-50/80 border-b border-gray-200 flex items-center justify-between">
                  <h2 className="text-xs font-black uppercase tracking-wider text-gray-600">
                    {group.group}
                  </h2>
                  <span className="text-[11px] font-semibold text-gray-400">
                    {visibleStatuses.length} status{visibleStatuses.length === 1 ? "" : "es"}
                  </span>
                </div>

                <div className="divide-y divide-gray-100">
                  {visibleStatuses.map((statusKey) => {
                    const statusRules = getRulesForStatus(statusKey);
                    const primaryRule = statusRules[0];
                    const hasAnyActive = statusRules.some((r) => r.enabled && r.templateName.trim());
                    const selectedDropdownVal = primaryRule
                      ? templates.some(
                          (t) =>
                            t.name === primaryRule.templateName &&
                            (t.language || "en") === (primaryRule.languageCode || "en")
                        )
                        ? `${primaryRule.templateName}__${primaryRule.languageCode || "en"}`
                        : "__CUSTOM__"
                      : "__NONE__";

                    return (
                      <div key={statusKey} className="p-4 sm:p-5 space-y-3">
                        {/* Summary Control Row per Status */}
                        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                          <div className="flex items-center gap-3 min-w-[220px]">
                            <button
                              type="button"
                              onClick={() => {
                                if (!primaryRule) {
                                  ensureRuleForStatus(statusKey, { enabled: true, templateName: "" });
                                } else {
                                  updateRuleById(primaryRule.id, { enabled: !primaryRule.enabled });
                                }
                              }}
                              className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors ${
                                primaryRule?.enabled ? "bg-emerald-500" : "bg-gray-200"
                              }`}
                              title={primaryRule?.enabled ? "Auto-Push ON" : "Auto-Push OFF"}
                            >
                              <span
                                className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow transition ${
                                  primaryRule?.enabled ? "translate-x-5" : "translate-x-0"
                                }`}
                              />
                            </button>

                            <div>
                              <div className="flex items-center gap-2">
                                <span className="text-sm font-bold text-gray-900">{statusKey}</span>
                                {hasAnyActive ? (
                                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                                    Auto-Push ON
                                  </span>
                                ) : primaryRule ? (
                                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-200">
                                    Paused / Incomplete
                                  </span>
                                ) : (
                                  <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-gray-100 text-gray-500">
                                    Don&apos;t Send
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-2 flex-1 lg:justify-end">
                            {/* Quick Template Dropdown */}
                            <select
                              value={selectedDropdownVal}
                              onChange={(e) => handleAssignForStatus(statusKey, e.target.value)}
                              className="px-3 py-2 text-xs font-semibold bg-white border border-gray-300 rounded-xl focus:outline-none focus:border-[#4f46e5] min-w-[230px] max-w-sm"
                            >
                              <option value="__NONE__">-- Do Not Send Template --</option>
                              {templates.map((t) => (
                                <option
                                  key={`${t.name}__${t.language}`}
                                  value={`${t.name}__${t.language}`}
                                >
                                  {t.name} ({t.language || "en"}
                                  {t.isCustomLocal
                                    ? " · CRM Manual"
                                    : ` · Meta · ${t.status || "APPROVED"}`})
                                </option>
                              ))}
                              <option value="__CUSTOM__">
                                Custom / Manually Edit Template Name...
                              </option>
                            </select>

                            {primaryRule && (
                              <button
                                type="button"
                                onClick={() =>
                                  setExpandedRuleIds((prev) => ({
                                    ...prev,
                                    [primaryRule.id]: !prev[primaryRule.id],
                                  }))
                                }
                                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-[#4f46e5] text-xs font-bold cursor-pointer"
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                                <span>
                                  {expandedRuleIds[primaryRule.id] ? "Hide Editor" : "Edit Details"}
                                </span>
                                {expandedRuleIds[primaryRule.id] ? (
                                  <ChevronUp className="w-3.5 h-3.5" />
                                ) : (
                                  <ChevronDown className="w-3.5 h-3.5" />
                                )}
                              </button>
                            )}

                            <button
                              type="button"
                              onClick={() => handleAddExtraRuleForStatus(statusKey)}
                              className="inline-flex items-center gap-1 px-2.5 py-2 rounded-xl border border-gray-200 hover:bg-gray-50 text-gray-600 text-[11px] font-bold cursor-pointer"
                              title="Assign an additional template to this status"
                            >
                              <Plus className="w-3.5 h-3.5" />
                              Multi
                            </button>
                          </div>
                        </div>

                        {/* Render Manual Editor Drawers for each Rule assigned to this Status */}
                        {statusRules.map((rule, ruleIdx) => {
                          const isExpanded = Boolean(expandedRuleIds[rule.id]) || !rule.templateName.trim();
                          if (!isExpanded && ruleIdx === 0) return null;

                          const previewValues = buildSampleMappings(
                            rule.variableMappings || [],
                            orgName
                          );
                          const renderedPreview = renderTemplatePreviewText(
                            rule.bodyText,
                            rule.variableMappings || [],
                            previewValues
                          );

                          return (
                            <div
                              key={rule.id}
                              className="mt-2 p-4 rounded-xl bg-gray-50/90 border border-gray-200 space-y-4"
                            >
                              <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-gray-200/70">
                                <div className="flex items-center gap-2">
                                  <span className="text-[11px] font-black uppercase tracking-wider text-gray-600">
                                    {statusRules.length > 1
                                      ? `Rule #${ruleIdx + 1} for "${rule.statusKey}"`
                                      : `Manual Editor — "${rule.statusKey}"`}
                                  </span>
                                  <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-gray-700 cursor-pointer ml-2">
                                    <input
                                      type="checkbox"
                                      checked={rule.enabled}
                                      onChange={(e) =>
                                        updateRuleById(rule.id, { enabled: e.target.checked })
                                      }
                                      className="rounded border-gray-300 text-[#4f46e5]"
                                    />
                                    Enabled
                                  </label>
                                </div>

                                <div className="flex items-center gap-2">
                                  <button
                                    type="button"
                                    disabled={testingRuleId === rule.id || !testLeadId}
                                    onClick={() => handleTestSendRule(rule)}
                                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold disabled:opacity-50 cursor-pointer"
                                  >
                                    {testingRuleId === rule.id ? (
                                      <Loader2 className="w-3 h-3 animate-spin" />
                                    ) : (
                                      <Send className="w-3 h-3" />
                                    )}
                                    Test Send
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setRules((prev) => prev.filter((r) => r.id !== rule.id))
                                    }
                                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-red-600 hover:bg-red-50 text-[11px] font-bold cursor-pointer"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                    Remove
                                  </button>
                                </div>
                              </div>

                              {/* Editable Meta Template Name, Language, Header Type */}
                              <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                                <div className="sm:col-span-5">
                                  <label className="block text-[11px] font-bold text-gray-600 mb-1">
                                    Meta Template Name (Exact Slug)
                                  </label>
                                  <input
                                    type="text"
                                    value={rule.templateName}
                                    onChange={(e) =>
                                      updateRuleById(rule.id, { templateName: e.target.value })
                                    }
                                    placeholder="e.g. stelar_welcome_v1"
                                    className="w-full px-3 py-2 text-xs font-semibold bg-white border border-gray-300 rounded-lg focus:outline-none focus:border-[#4f46e5]"
                                  />
                                </div>

                                <div className="sm:col-span-3">
                                  <label className="block text-[11px] font-bold text-gray-600 mb-1">
                                    Language Code
                                  </label>
                                  <input
                                    type="text"
                                    value={rule.languageCode}
                                    onChange={(e) =>
                                      updateRuleById(rule.id, { languageCode: e.target.value })
                                    }
                                    placeholder="en or en_US"
                                    className="w-full px-3 py-2 text-xs bg-white border border-gray-300 rounded-lg focus:outline-none focus:border-[#4f46e5]"
                                  />
                                </div>

                                <div className="sm:col-span-4">
                                  <label className="block text-[11px] font-bold text-gray-600 mb-1">
                                    Header Type
                                  </label>
                                  <select
                                    value={rule.headerType || "NONE"}
                                    onChange={(e) =>
                                      updateRuleById(rule.id, {
                                        headerType: e.target.value as StatusTemplateRule["headerType"],
                                      })
                                    }
                                    className="w-full px-3 py-2 text-xs bg-white border border-gray-300 rounded-lg focus:outline-none focus:border-[#4f46e5]"
                                  >
                                    <option value="NONE">None</option>
                                    <option value="TEXT">Text Header</option>
                                    <option value="IMAGE">Image Header (URL)</option>
                                    <option value="DOCUMENT">Document / PDF Header (URL)</option>
                                    <option value="VIDEO">Video Header (URL)</option>
                                  </select>
                                </div>
                              </div>

                              {(rule.headerType === "IMAGE" ||
                                rule.headerType === "DOCUMENT" ||
                                rule.headerType === "VIDEO") && (
                                <div>
                                  <label className="block text-[11px] font-bold text-gray-600 mb-1">
                                    Header {rule.headerType} Public HTTPS URL
                                  </label>
                                  <input
                                    type="url"
                                    value={rule.headerMediaUrl || ""}
                                    onChange={(e) =>
                                      updateRuleById(rule.id, { headerMediaUrl: e.target.value })
                                    }
                                    placeholder="https://crm.stelar.in/uploads/brochure.pdf"
                                    className="w-full px-3 py-2 text-xs bg-white border border-gray-300 rounded-lg focus:outline-none focus:border-[#4f46e5]"
                                  />
                                </div>
                              )}

                              {/* Editable Message Body + Live Preview Side-by-Side */}
                              <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
                                <div>
                                  <div className="flex items-center justify-between mb-1">
                                    <label className="text-[11px] font-bold text-gray-600">
                                      Template Message Body (Editable inside CRM)
                                    </label>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        handleSyncVarsFromBody(
                                          rule.id,
                                          rule.bodyText || "",
                                          rule.statusKey
                                        )
                                      }
                                      className="text-[11px] font-bold text-[#4f46e5] hover:underline cursor-pointer"
                                    >
                                      Detect Variables
                                    </button>
                                  </div>
                                  <textarea
                                    rows={4}
                                    value={rule.bodyText || ""}
                                    onChange={(e) =>
                                      handleSyncVarsFromBody(rule.id, e.target.value, rule.statusKey)
                                    }
                                    placeholder="Hi {{1}}, your site visit is scheduled for {{2}} at {{3}}..."
                                    className="w-full p-2.5 text-xs bg-white border border-gray-300 rounded-lg focus:outline-none focus:border-[#4f46e5] font-sans leading-relaxed"
                                  />
                                </div>

                                <div className="flex flex-col">
                                  <div className="flex items-center gap-1.5 text-[11px] font-bold text-emerald-700 mb-1">
                                    <Eye className="w-3.5 h-3.5" />
                                    Live Customer Preview
                                  </div>
                                  <div className="flex-1 p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-gray-800 whitespace-pre-wrap leading-relaxed">
                                    {renderedPreview}
                                  </div>
                                </div>
                              </div>

                              {/* Variable Mappings */}
                              <div className="space-y-2">
                                <div className="flex items-center justify-between">
                                  <span className="text-[11px] font-bold text-gray-600">
                                    Template Variables ({rule.variableMappings?.length || 0})
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => handleAddRuleVariable(rule.id)}
                                    className="inline-flex items-center gap-1 text-[11px] font-bold text-[#4f46e5] hover:underline cursor-pointer"
                                  >
                                    <Plus className="w-3 h-3" />
                                    Add Variable
                                  </button>
                                </div>

                                {(rule.variableMappings || []).length > 0 ? (
                                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                                    {(rule.variableMappings || []).map((vm, vIdx) => (
                                      <div
                                        key={`${rule.id}_var_${vIdx}`}
                                        className="flex items-center gap-2 bg-white p-2 rounded-lg border border-gray-200"
                                      >
                                        <input
                                          type="text"
                                          value={vm.token}
                                          onChange={(e) =>
                                            handleRuleVarChange(rule.id, vIdx, {
                                              token: e.target.value,
                                            })
                                          }
                                          title="Variable name or index (e.g. 1 or customer_name)"
                                          className="w-16 px-2 py-1 text-[11px] font-mono font-bold text-[#4f46e5] bg-indigo-50 border border-indigo-200 rounded text-center"
                                        />
                                        <select
                                          value={vm.source}
                                          onChange={(e) =>
                                            handleRuleVarChange(rule.id, vIdx, {
                                              source: e.target.value as TemplateVarSource,
                                            })
                                          }
                                          className="flex-1 px-2 py-1 text-xs bg-white border border-gray-200 rounded focus:outline-none focus:border-[#4f46e5]"
                                        >
                                          {TEMPLATE_VARIABLE_SOURCE_OPTIONS.map((opt) => (
                                            <option key={opt.value} value={opt.value}>
                                              {opt.label}
                                            </option>
                                          ))}
                                        </select>
                                        {vm.source === "static" && (
                                          <input
                                            type="text"
                                            value={vm.staticValue || ""}
                                            onChange={(e) =>
                                              handleRuleVarChange(rule.id, vIdx, {
                                                staticValue: e.target.value,
                                              })
                                            }
                                            placeholder="Custom text"
                                            className="w-28 px-2 py-1 text-xs bg-white border border-gray-200 rounded focus:outline-none focus:border-[#4f46e5]"
                                          />
                                        )}
                                        <button
                                          type="button"
                                          onClick={() => handleRemoveRuleVariable(rule.id, vIdx)}
                                          className="p-1 text-gray-400 hover:text-red-500 cursor-pointer"
                                          title="Remove variable"
                                        >
                                          <X className="w-3.5 h-3.5" />
                                        </button>
                                      </div>
                                    ))}
                                  </div>
                                ) : (
                                  <p className="text-[11px] text-gray-400">
                                    No variables detected. Add placeholders like {`{{1}}`} in the body text or click + Add Variable.
                                  </p>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* ==================== TAB 2: TEMPLATE LIBRARY & MANUAL EDITOR ==================== */}
      {activeTab === "library" && (
        <div className="space-y-5">
          {/* Manual Create / Edit Template Form */}
          {tmplForm && (
            <div className="bg-white rounded-2xl border-2 border-[#4f46e5]/30 shadow-sm p-5 sm:p-6 space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-gray-100">
                <h2 className="text-base font-black text-gray-900">
                  {editingTemplateKey === "__NEW__"
                    ? "Create New Template in CRM"
                    : `Edit Template: ${tmplForm.name}`}
                </h2>
                <button
                  type="button"
                  onClick={() => {
                    setTmplForm(null);
                    setEditingTemplateKey(null);
                  }}
                  className="p-1.5 rounded-lg text-gray-400 hover:text-gray-700 hover:bg-gray-100 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                <div className="sm:col-span-5">
                  <label className="block text-[11px] font-bold text-gray-600 mb-1">
                    Template Name (lowercase slug matching Meta)
                  </label>
                  <input
                    type="text"
                    value={tmplForm.name}
                    onChange={(e) => setTmplForm({ ...tmplForm, name: e.target.value })}
                    placeholder="e.g. site_visit_scheduled_v1"
                    className="w-full px-3 py-2 text-xs font-semibold bg-white border border-gray-300 rounded-lg focus:outline-none focus:border-[#4f46e5]"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-bold text-gray-600 mb-1">
                    Language
                  </label>
                  <input
                    type="text"
                    value={tmplForm.language}
                    onChange={(e) => setTmplForm({ ...tmplForm, language: e.target.value })}
                    placeholder="en"
                    className="w-full px-3 py-2 text-xs bg-white border border-gray-300 rounded-lg focus:outline-none focus:border-[#4f46e5]"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-bold text-gray-600 mb-1">
                    Category
                  </label>
                  <select
                    value={tmplForm.category}
                    onChange={(e) =>
                      setTmplForm({
                        ...tmplForm,
                        category: e.target.value as "UTILITY" | "MARKETING" | "AUTHENTICATION",
                      })
                    }
                    className="w-full px-3 py-2 text-xs bg-white border border-gray-300 rounded-lg focus:outline-none focus:border-[#4f46e5]"
                  >
                    <option value="UTILITY">UTILITY</option>
                    <option value="MARKETING">MARKETING</option>
                    <option value="AUTHENTICATION">AUTHENTICATION</option>
                  </select>
                </div>

                <div className="sm:col-span-3">
                  <label className="block text-[11px] font-bold text-gray-600 mb-1">
                    Header Format
                  </label>
                  <select
                    value={tmplForm.headerType}
                    onChange={(e) =>
                      setTmplForm({
                        ...tmplForm,
                        headerType: e.target.value as
                          | "NONE"
                          | "TEXT"
                          | "IMAGE"
                          | "DOCUMENT"
                          | "VIDEO",
                      })
                    }
                    className="w-full px-3 py-2 text-xs bg-white border border-gray-300 rounded-lg focus:outline-none focus:border-[#4f46e5]"
                  >
                    <option value="NONE">None</option>
                    <option value="TEXT">Text Header</option>
                    <option value="IMAGE">Image Header</option>
                    <option value="DOCUMENT">Document Header</option>
                    <option value="VIDEO">Video Header</option>
                  </select>
                </div>
              </div>

              {tmplForm.headerType === "TEXT" && (
                <div>
                  <label className="block text-[11px] font-bold text-gray-600 mb-1">
                    Header Text
                  </label>
                  <input
                    type="text"
                    value={tmplForm.headerText}
                    onChange={(e) => setTmplForm({ ...tmplForm, headerText: e.target.value })}
                    placeholder="e.g. Stelar Interiors Update"
                    className="w-full px-3 py-2 text-xs bg-white border border-gray-300 rounded-lg focus:outline-none focus:border-[#4f46e5]"
                  />
                </div>
              )}

              <div>
                <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
                  <label className="text-[11px] font-bold text-gray-600">
                    Template Body Text
                  </label>
                  <div className="flex items-center gap-1.5">
                    {["1", "2", "3", "4"].map((idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() =>
                          setTmplForm({
                            ...tmplForm,
                            bodyText: `${tmplForm.bodyText}{{${idx}}}`,
                          })
                        }
                        className="px-2 py-0.5 rounded bg-indigo-50 hover:bg-indigo-100 text-[#4f46e5] text-[11px] font-mono font-bold cursor-pointer"
                      >
                        + {`{{${idx}}}`}
                      </button>
                    ))}
                  </div>
                </div>
                <textarea
                  rows={5}
                  value={tmplForm.bodyText}
                  onChange={(e) => setTmplForm({ ...tmplForm, bodyText: e.target.value })}
                  className="w-full p-3 text-xs bg-white border border-gray-300 rounded-lg focus:outline-none focus:border-[#4f46e5] leading-relaxed"
                />
                <div className="mt-1 text-[11px] text-gray-500">
                  Detected variables:{" "}
                  {extractTemplateVariables(tmplForm.bodyText).length > 0
                    ? extractTemplateVariables(tmplForm.bodyText)
                        .map((t) => `{{${t}}}`)
                        .join(", ")
                    : "None"}
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-gray-600 mb-1">
                  Optional Footer Text
                </label>
                <input
                  type="text"
                  value={tmplForm.footerText}
                  onChange={(e) => setTmplForm({ ...tmplForm, footerText: e.target.value })}
                  placeholder="e.g. Stelar Interiors Team"
                  className="w-full px-3 py-2 text-xs bg-white border border-gray-300 rounded-lg focus:outline-none focus:border-[#4f46e5]"
                />
              </div>

              <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-gray-100">
                <button
                  type="button"
                  disabled={savingLibrary || submittingMeta}
                  onClick={() => handleSaveTemplateForm(false)}
                  className="inline-flex items-center px-4 py-2 rounded-xl bg-gray-900 hover:bg-black text-white text-xs font-bold disabled:opacity-50 cursor-pointer"
                >
                  {savingLibrary && !submittingMeta ? (
                    <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" />
                  ) : (
                    <Save className="w-3.5 h-3.5 mr-1.5" />
                  )}
                  Save in CRM Library
                </button>

                <button
                  type="button"
                  disabled={savingLibrary || submittingMeta}
                  onClick={() => handleSaveTemplateForm(true)}
                  className="inline-flex items-center px-4 py-2 rounded-xl bg-[#4f46e5] hover:bg-indigo-700 text-white text-xs font-bold disabled:opacity-50 cursor-pointer"
                >
                  {submittingMeta ? (
                    <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" />
                  ) : (
                    <UploadCloud className="w-3.5 h-3.5 mr-1.5" />
                  )}
                  Submit New Template to Meta API
                </button>
              </div>
            </div>
          )}

          {/* Library Search & Header */}
          <div className="bg-white rounded-2xl border border-gray-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={librarySearch}
                onChange={(e) => setLibrarySearch(e.target.value)}
                placeholder="Search templates by name, category, or message text..."
                className="w-full pl-9 pr-3 py-2 text-xs bg-gray-50 border border-gray-200 rounded-xl focus:bg-white focus:outline-none focus:border-[#4f46e5]"
              />
            </div>

            <button
              type="button"
              onClick={openCreateTemplate}
              className="inline-flex items-center px-4 py-2 rounded-xl bg-[#4f46e5] hover:bg-indigo-700 text-white text-xs font-bold cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5 mr-1.5" />
              New Template
            </button>
          </div>

          {/* Template Cards Grid */}
          {filteredLibrary.length === 0 ? (
            <div className="bg-white rounded-2xl border border-dashed border-gray-300 p-10 text-center space-y-2">
              <BookOpen className="w-7 h-7 text-[#4f46e5] mx-auto" />
              <div className="text-sm font-bold text-gray-900">No templates in library yet</div>
              <p className="text-xs text-gray-500 max-w-md mx-auto">
                Click <strong>Sync from Meta</strong> to pull your approved templates from Meta Business Manager, or click <strong>New Template</strong> to create/edit templates inside the CRM.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filteredLibrary.map((tmpl) => {
                const key = `${tmpl.name}__${tmpl.language}`;
                const assignedStatuses = rules
                  .filter((r) => r.enabled && r.templateName === tmpl.name)
                  .map((r) => r.statusKey);

                return (
                  <div
                    key={key}
                    className="bg-white rounded-2xl border border-gray-200 p-4 flex flex-col justify-between space-y-3 shadow-2xs"
                  >
                    <div className="space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="text-sm font-bold text-gray-900">{tmpl.name}</span>
                            <span className="px-1.5 py-0.5 rounded bg-gray-100 text-gray-600 text-[10px] font-bold">
                              {tmpl.language || "en"}
                            </span>
                            {tmpl.category && (
                              <span className="px-1.5 py-0.5 rounded bg-indigo-50 text-[#4f46e5] text-[10px] font-bold">
                                {tmpl.category}
                              </span>
                            )}
                            <span
                              className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                                tmpl.isCustomLocal
                                  ? "bg-amber-50 text-amber-700 border border-amber-200"
                                  : tmpl.status === "REJECTED"
                                  ? "bg-red-50 text-red-700 border border-red-200"
                                  : tmpl.status && tmpl.status !== "APPROVED"
                                  ? "bg-amber-50 text-amber-700 border border-amber-200"
                                  : "bg-emerald-50 text-emerald-700 border border-emerald-200"
                              }`}
                            >
                              {tmpl.isCustomLocal ? "CRM Manual" : tmpl.status || "APPROVED"}
                            </span>
                          </div>
                          {assignedStatuses.length > 0 && (
                            <div className="text-[11px] text-emerald-700 font-semibold mt-1">
                              Active on: {assignedStatuses.join(", ")}
                            </div>
                          )}
                        </div>

                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openEditTemplate(tmpl)}
                            className="p-1.5 rounded-lg text-gray-500 hover:text-[#4f46e5] hover:bg-indigo-50 cursor-pointer"
                            title="Edit Template in CRM"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteTemplate(tmpl)}
                            className="p-1.5 rounded-lg text-gray-400 hover:text-red-600 hover:bg-red-50 cursor-pointer"
                            title="Remove from CRM Library"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>

                      <div className="p-2.5 rounded-xl bg-gray-50 border border-gray-100 text-xs text-gray-700 whitespace-pre-wrap line-clamp-4">
                        {tmpl.bodyText || "(No body preview saved)"}
                      </div>
                    </div>

                    <div className="pt-2 border-t border-gray-100 flex items-center gap-2">
                      <select
                        value={quickAssignTarget[key] || "Fresh"}
                        onChange={(e) =>
                          setQuickAssignTarget((prev) => ({ ...prev, [key]: e.target.value }))
                        }
                        className="flex-1 px-2.5 py-1.5 text-xs bg-gray-50 border border-gray-200 rounded-lg"
                      >
                        {TEMPLATE_TRIGGER_STATUS_OPTIONS.map((grp) => (
                          <optgroup key={grp.group} label={grp.group}>
                            {grp.values.map((st) => (
                              <option key={st} value={st}>
                                {st}
                              </option>
                            ))}
                          </optgroup>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={() => handleQuickAssignFromLibrary(tmpl)}
                        className="px-3 py-1.5 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-[#4f46e5] text-xs font-bold cursor-pointer shrink-0"
                      >
                        Assign to Status
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
