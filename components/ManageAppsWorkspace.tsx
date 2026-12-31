"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Layers,
  Plus,
  Trash2,
  UserPlus,
  Copy,
  Check,
  Shield,
  RefreshCw,
  AlertTriangle,
  KeyRound,
  Lock,
  Pencil,
  Sparkles,
} from "lucide-react";
import { WorkspaceHeader } from "@/components/WorkspaceHeader";
import { buildAgentIntegrationPrompt } from "@/lib/agent-prompt";

type WorkspaceRole = "admin" | "elevated_viewer" | "viewer";

interface ManagedApp {
  id: string;
  name: string;
  description?: string;
  events?: Record<string, string[]>;
  hasReadback?: boolean;
  activeKeys?: Array<{ keyId: string; prefix: string; createdAt: string }>;
  encryption?: {
    hkdfSalt?: string;
    hkdfInfo?: string;
    keys: Array<{ id: string; label: string; createdAt: string }>;
  };
}

interface ManagedUser {
  email: string;
  scope: string;
  role: WorkspaceRole;
  hasCustomKey: boolean;
}

interface ConfirmActionState {
  title: string;
  message: string;
  confirmLabel: string;
  variant: "danger" | "default";
  requireTypedText?: string;
  onConfirm: () => Promise<void>;
}

const ROLE_META: Record<WorkspaceRole, { label: string; desc: string; badgeCls: string }> = {
  viewer: {
    label: "Normal Viewer",
    desc: "Audit metadata only · encrypted payloads stay locked",
    badgeCls: "bg-[#F2EFE9] text-[#4A4843] border-[#E5E2DA]",
  },
  elevated_viewer: {
    label: "Elevated Viewer",
    desc: "Decrypts payloads, runs reports & exports CSV",
    badgeCls: "bg-amber-50 text-amber-800 border-amber-200/80",
  },
  admin: {
    label: "Admin",
    desc: "Full access · manage apps, keys & user roles",
    badgeCls: "bg-[#181817] text-[#EFECE6] border-[#181817]",
  },
};

export function ManageAppsWorkspace() {
  const [apps, setApps] = useState<ManagedApp[]>([]);
  const [users, setUsers] = useState<ManagedUser[]>([]);
  const [canManage, setCanManage] = useState(false);
  const [isGlobalAdmin, setIsGlobalAdmin] = useState(false);
  const [forbidden, setForbidden] = useState(false);
  const [confirmAction, setConfirmAction] = useState<ConfirmActionState | null>(null);
  const [confirmInput, setConfirmInput] = useState("");
  const [confirming, setConfirming] = useState(false);
  const [copiedPromptAppId, setCopiedPromptAppId] = useState<string | null>(null);
  const [apiSynced, setApiSynced] = useState(true);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [issuedKey, setIssuedKey] = useState<{ appId: string; token: string } | null>(null);
  const [copiedKey, setCopiedKey] = useState(false);
  const [selectedAppFilter, setSelectedAppFilter] = useState<string>("all");

  // Add App form
  const [newAppId, setNewAppId] = useState("");
  const [newAppName, setNewAppName] = useState("");
  const [newAppDesc, setNewAppDesc] = useState("");
  const [newDomain, setNewDomain] = useState("usage");
  const [newEventsCsv, setNewEventsCsv] = useState("EVENT_CREATED, EVENT_UPDATED");
  const [newHasReadback, setNewHasReadback] = useState(true);

  // Add User form
  const [newEmail, setNewEmail] = useState("");
  const [newScope, setNewScope] = useState("continuum-home");
  const [newRole, setNewRole] = useState<WorkspaceRole>("viewer");

  // Per-app encryption key editor
  const [encAppId, setEncAppId] = useState<string | null>(null);
  const [encLabel, setEncLabel] = useState("prd");
  const [encSecret, setEncSecret] = useState("");
  const [encSalt, setEncSalt] = useState("");
  const [encInfo, setEncInfo] = useState("");

  // Per-app events editor
  const [editAppId, setEditAppId] = useState<string | null>(null);
  const [editEventsMap, setEditEventsMap] = useState<Record<string, string[]>>({});
  const [newEventByDomain, setNewEventByDomain] = useState<Record<string, string>>({});
  const [newEditDomain, setNewEditDomain] = useState("");
  const [editReadback, setEditReadback] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/apps", { cache: "no-store" });
      if (res.status === 403) {
        setForbidden(true);
        return;
      }
      const data = await res.json();
      if (!res.ok) throw new Error(data?.message || data?.error || `HTTP ${res.status}`);
      const loadedApps: ManagedApp[] = Array.isArray(data.apps) ? data.apps : [];
      setApps(loadedApps);
      setUsers(Array.isArray(data.users) ? data.users : []);
      setCanManage(Boolean(data.canManage));
      setIsGlobalAdmin(Boolean(data.isGlobalAdmin));
      setApiSynced(data.apiSynced !== false);
      if (loadedApps.length > 0 && !loadedApps.some((a) => a.id === newScope)) {
        setNewScope(loadedApps[0].id);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load apps");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleAddApp = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      const domain = newDomain.trim().toLowerCase().replace(/[^a-z0-9_]/g, "_") || "usage";
      const eventList = newEventsCsv
        .split(",")
        .map((s) => s.trim().toUpperCase())
        .filter(Boolean);
      const events = eventList.length ? { [domain]: eventList } : {};

      const res = isGlobalAdmin
        ? await fetch("/api/apps", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              kind: "app",
              id: newAppId,
              name: newAppName || newAppId,
              description: newAppDesc,
              events,
              hasReadback: newHasReadback,
            }),
          })
        : await fetch("/api/apps/onboard", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              id: newAppId,
              domain,
              events: eventList,
            }),
          });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || `HTTP ${res.status}`);
      const createdId = newAppId.trim().toLowerCase();
      setNewAppId("");
      setNewAppName("");
      setNewAppDesc("");
      if (data.apiKey) {
        setIssuedKey({ appId: createdId, token: data.apiKey });
      }
      setNotice(
        !isGlobalAdmin || data.apiSynced
          ? `App "${createdId}" registered in monolith-api & BigQuery.`
          : data.persisted === "file"
            ? "App saved locally (monolith-api admin endpoint not reached)."
            : "App added in memory."
      );
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not add app");
    } finally {
      setSaving(false);
    }
  };

  const copyAgentPrompt = async (appId: string, events?: Record<string, string[]>) => {
    const prompt = buildAgentIntegrationPrompt({ appId, events });
    await navigator.clipboard.writeText(prompt);
    setCopiedPromptAppId(appId);
    setNotice(`Copied AI agent integration prompt for "${appId}".`);
    setTimeout(() => setCopiedPromptAppId((cur) => (cur === appId ? null : cur)), 2500);
  };

  const requestConfirm = (action: ConfirmActionState) => {
    setConfirmInput("");
    setConfirmAction(action);
  };

  const executeConfirm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!confirmAction) return;
    if (
      confirmAction.requireTypedText &&
      confirmInput.trim() !== confirmAction.requireTypedText
    ) {
      return;
    }
    setConfirming(true);
    try {
      await confirmAction.onConfirm();
      setConfirmAction(null);
      setConfirmInput("");
    } finally {
      setConfirming(false);
    }
  };

  const handleRotateKey = async (appId: string) => {
    setSaving(true);
    setError(null);
    try {
      const res = await fetch("/api/apps", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kind: "rotate-key", id: appId }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || `HTTP ${res.status}`);
      if (data.apiKey) {
        setIssuedKey({ appId, token: data.apiKey });
      }
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not rotate key");
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteApp = async (id: string) => {
    setSaving(true);
    setError(null);
    try {
      const res = await fetch(`/api/apps?kind=app&id=${encodeURIComponent(id)}`, { method: "DELETE" });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || `HTTP ${res.status}`);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not remove app");
    } finally {
      setSaving(false);
    }
  };

  const handleAddUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch("/api/apps", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind: "user",
          email: newEmail,
          scope: newScope,
          role: newRole,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || `HTTP ${res.status}`);
      setNewEmail("");
      setNotice("User access saved to Firestore.");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save user");
    } finally {
      setSaving(false);
    }
  };

  const handleUpdateUser = async (email: string, patch: { scope?: string; role?: WorkspaceRole }) => {
    setSaving(true);
    setError(null);
    try {
      const res = await fetch("/api/apps", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, ...patch }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || `HTTP ${res.status}`);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update user");
    } finally {
      setSaving(false);
    }
  };

  const handleRemoveUser = async (email: string) => {
    setSaving(true);
    setError(null);
    try {
      const res = await fetch(`/api/apps?kind=user&email=${encodeURIComponent(email)}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || `HTTP ${res.status}`);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not remove user");
    } finally {
      setSaving(false);
    }
  };

  const openEditEvents = (app: ManagedApp) => {
    if (editAppId === app.id) {
      setEditAppId(null);
      return;
    }
    const copy: Record<string, string[]> = {};
    for (const [domain, evs] of Object.entries(app.events ?? {})) {
      copy[domain] = [...evs];
    }
    setEditEventsMap(copy);
    setNewEventByDomain({});
    setNewEditDomain("");
    setEditReadback(Boolean(app.hasReadback));
    setEditAppId(app.id);
    setEncAppId(null);
  };

  const normalizeEventToken = (token: string): string => {
    const trimmed = token.trim();
    if (!trimmed) return "";
    const [namePart, actionPart] = trimmed.split(":", 2);
    const cleanName = namePart
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9_]+/g, "_")
      .replace(/^_+|_+$/g, "");
    if (!cleanName) return "";
    if (actionPart) {
      const cleanAction = actionPart.trim().toLowerCase();
      if (cleanAction === "create" || cleanAction === "update" || cleanAction === "delete") {
        return `${cleanName}:${cleanAction}`;
      }
    }
    return cleanName;
  };

  const addEventToDomain = (domain: string) => {
    const tokens = (newEventByDomain[domain] ?? "")
      .split(",")
      .map(normalizeEventToken)
      .filter(Boolean);
    if (tokens.length === 0) return;
    setEditEventsMap((prev) => {
      const cur = prev[domain] ?? [];
      const next = [...cur];
      for (const tok of tokens) {
        if (!next.includes(tok)) next.push(tok);
      }
      return { ...prev, [domain]: next };
    });
    setNewEventByDomain((prev) => ({ ...prev, [domain]: "" }));
  };

  const removeEventFromDomain = (domain: string, ev: string) => {
    setEditEventsMap((prev) => ({
      ...prev,
      [domain]: (prev[domain] ?? []).filter((item) => item !== ev),
    }));
  };

  const addDomainToEditor = () => {
    const dom = newEditDomain.trim().toLowerCase().replace(/[^a-z0-9_]/g, "_");
    if (!dom) return;
    setEditEventsMap((prev) => (prev[dom] ? prev : { ...prev, [dom]: [] }));
    setNewEditDomain("");
  };

  const removeDomainFromEditor = (domain: string) => {
    setEditEventsMap((prev) => {
      const next = { ...prev };
      delete next[domain];
      return next;
    });
  };

  const handleSaveEvents = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editAppId) return;
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      const events: Record<string, string[]> = {};
      for (const [domain, evs] of Object.entries(editEventsMap)) {
        if (evs.length > 0) events[domain] = evs;
      }

      const res = await fetch("/api/apps", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind: "update-app",
          id: editAppId,
          events,
          hasReadback: editReadback,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || `HTTP ${res.status}`);
      setNotice(`Events updated for "${editAppId}".`);
      setEditAppId(null);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update events");
    } finally {
      setSaving(false);
    }
  };

  const handleAddEncryptionKey = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!encAppId) return;
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch("/api/apps", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind: "add-encryption-key",
          appId: encAppId,
          label: encLabel,
          secret: encSecret,
          hkdfSalt: encSalt || undefined,
          hkdfInfo: encInfo || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || `HTTP ${res.status}`);
      setEncSecret("");
      setNotice(`Wrapped encryption key (${encLabel}) saved for "${encAppId}".`);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save encryption key");
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteEncryptionKey = async (appId: string, keyId: string) => {
    setSaving(true);
    setError(null);
    try {
      const res = await fetch(
        `/api/apps?kind=encryption-key&appId=${encodeURIComponent(appId)}&keyId=${encodeURIComponent(keyId)}`,
        { method: "DELETE" }
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || `HTTP ${res.status}`);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not remove encryption key");
    } finally {
      setSaving(false);
    }
  };

  const filteredUsers = useMemo(() => {
    if (selectedAppFilter === "all") return users;
    return users.filter((u) => u.scope === selectedAppFilter || u.scope === "all");
  }, [users, selectedAppFilter]);

  return (
    <div className="min-h-screen flex flex-col font-sans bg-[var(--bg-primary)] text-[var(--text-primary)]">
      <WorkspaceHeader
        actions={
          <button
            type="button"
            onClick={load}
            disabled={loading}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#FDFCFA] border border-[#E5E2DA] shadow-xs text-xs font-medium text-[#181817] hover:bg-[#F7F5F0] transition-colors disabled:opacity-50 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
            <span className="hidden sm:inline">Refresh</span>
          </button>
        }
      />

      <main className="flex-1 max-w-[1750px] w-full mx-auto px-3.5 sm:px-6 lg:px-8 pt-4 sm:pt-6 pb-24 sm:pb-10 space-y-5">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#E6E2D9]/80 text-[10px] font-mono font-semibold uppercase tracking-[0.12em] text-[var(--text-secondary)]">
            <span className="w-1.5 h-1.5 rounded-full bg-[var(--accent)]" />
            <span>Access Control</span>
          </div>
          <h1 className="text-xl sm:text-2xl font-semibold tracking-[-0.02em]">
            Manage Apps &amp; Roles
          </h1>
          <p className="text-xs text-[#6F6D68]">
            Register connected apps, assign Google user emails to an app scope, and configure workspace roles.
          </p>
        </div>

        {forbidden ? (
          <div className="rounded-2xl border border-[#E5E2DA] bg-[#FDFCFA] p-8 text-center space-y-2 shadow-xs">
            <Shield className="w-6 h-6 text-[var(--accent)] mx-auto" />
            <div className="text-sm font-semibold text-[#181817]">Admin Access Required</div>
            <p className="text-xs text-[#6F6D68]">
              Only users with the <code className="font-mono">admin</code> role can manage apps, keys, and roles.
            </p>
          </div>
        ) : (
        <>
        {!loading && !canManage && !forbidden && (
          <div className="flex items-center gap-2 rounded-2xl border border-[#E5E2DA] bg-[#FDFCFA] px-4 py-3 text-xs text-[#6F6D68]">
            <Shield className="w-4 h-4 text-[var(--accent)] shrink-0" />
            <span>Read-only view — Admin role is required to add apps, rotate keys, or edit user permissions.</span>
          </div>
        )}

        {!apiSynced && (
          <div className="flex items-start gap-2 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-800">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>
              <code>monolith-api</code> admin endpoints are not reachable yet — showing baseline apps. Deploy <code>monolith-api</code> to enable live Firestore sync.
            </span>
          </div>
        )}

        {error && (
          <div className="flex items-start gap-2 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <span className="font-mono break-all">{error}</span>
          </div>
        )}

        {notice && (
          <div className="flex items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-800">
            <Check className="w-4 h-4 shrink-0" />
            <span>{notice}</span>
          </div>
        )}

        {issuedKey && (
          <div className="rounded-2xl border border-[#181817] bg-[#181817] text-[#EFECE6] p-4 sm:p-5 space-y-2.5 shadow-lg">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-semibold">
                <KeyRound className="w-4 h-4 text-[var(--accent)]" />
                <span>API Key for {issuedKey.appId} (copy now — shown once)</span>
              </div>
              <button
                type="button"
                onClick={() => setIssuedKey(null)}
                className="text-[11px] text-[#A8A59E] hover:text-white cursor-pointer"
              >
                Dismiss
              </button>
            </div>
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
              <code className="flex-1 px-3.5 py-2 rounded-xl bg-[#262624] font-mono text-xs break-all select-all">
                {issuedKey.token}
              </code>
              <button
                type="button"
                onClick={async () => {
                  await navigator.clipboard.writeText(issuedKey.token);
                  setCopiedKey(true);
                  setTimeout(() => setCopiedKey(false), 2000);
                }}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-full bg-[#EFECE6] text-[#181817] text-xs font-medium cursor-pointer shrink-0"
              >
                {copiedKey ? <Check className="w-3.5 h-3.5 text-emerald-700" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedKey ? "Copied" : "Copy Key"}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  const targetApp = apps.find((a) => a.id === issuedKey.appId);
                  void copyAgentPrompt(issuedKey.appId, targetApp?.events);
                }}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-full bg-[#2B2B29] border border-[#3F3F3C] text-[#EFECE6] hover:bg-[#3A3A37] text-xs font-medium cursor-pointer shrink-0"
              >
                {copiedPromptAppId === issuedKey.appId ? (
                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                ) : (
                  <Sparkles className="w-3.5 h-3.5 text-[var(--accent)]" />
                )}
                <span>{copiedPromptAppId === issuedKey.appId ? "Prompt Copied" : "Copy Agent Prompt"}</span>
              </button>
            </div>
          </div>
        )}

        {/* Role Legend */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          {(["viewer", "elevated_viewer", "admin"] as const).map((r) => (
            <div
              key={r}
              className="rounded-2xl bg-[#FDFCFA] border border-[#E5E2DA] p-3.5 flex items-center justify-between gap-3 shadow-[0_1px_2px_rgba(24,24,23,0.03)]"
            >
              <div className="min-w-0">
                <div className="text-xs font-semibold text-[#181817]">{ROLE_META[r].label}</div>
                <div className="text-[11px] text-[#6F6D68] truncate">{ROLE_META[r].desc}</div>
              </div>
              <span
                className={`px-2.5 py-0.5 rounded-full border text-[10px] font-medium shrink-0 ${ROLE_META[r].badgeCls}`}
              >
                {r}
              </span>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Left: Registered Apps */}
          <section className="lg:col-span-5 rounded-2xl sm:rounded-3xl border border-[#E5E2DA] bg-[#FDFCFA] shadow-[0_1px_3px_rgba(24,24,23,0.04)] overflow-hidden">
            <div className="px-4 sm:px-5 py-3.5 border-b border-[#EFECE6] flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Layers className="w-4 h-4 text-[var(--accent)]" />
                <h2 className="text-sm font-semibold">Registered Apps</h2>
              </div>
              <span className="text-[11px] font-mono text-[#8C8982]">{apps.length} apps</span>
            </div>

            <div className="divide-y divide-[#EFECE6]">
              {apps.map((app) => {
                const count = users.filter((u) => u.scope === app.id || u.scope === "all").length;
                return (
                  <div key={app.id} className="px-4 sm:px-5 py-3.5 space-y-2.5">
                    <div className="flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-medium text-[#181817] truncate">{app.name}</span>
                          <span className="px-2 py-0.5 rounded-full bg-[#F2EFE9] text-[#4A4843] text-[10px] font-mono">
                            {app.id}
                          </span>
                          {app.activeKeys?.[0] && (
                            <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200/80 text-[10px] font-mono">
                              {app.activeKeys[0].prefix}
                            </span>
                          )}
                          {app.encryption?.keys?.length ? (
                            <span className="px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200/80 text-[10px] font-mono">
                              {app.encryption.keys.length} enc key{app.encryption.keys.length === 1 ? "" : "s"}
                            </span>
                          ) : null}
                        </div>
                        {app.description && (
                          <p className="text-xs text-[#6F6D68] mt-0.5 truncate">{app.description}</p>
                        )}
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <span className="text-[11px] font-mono text-[#8C8982] mr-1">{count} users</span>
                        <button
                          type="button"
                          onClick={() => void copyAgentPrompt(app.id, app.events)}
                          className="p-1.5 rounded-full text-[#6F6D68] hover:text-[#181817] hover:bg-[#F2EFE9] transition-colors cursor-pointer"
                          title="Copy AI agent integration prompt"
                        >
                          {copiedPromptAppId === app.id ? (
                            <Check className="w-3.5 h-3.5 text-emerald-600" />
                          ) : (
                            <Sparkles className="w-3.5 h-3.5" />
                          )}
                        </button>
                        {canManage && (
                          <>
                            <button
                              type="button"
                              onClick={() => openEditEvents(app)}
                              className={`p-1.5 rounded-full transition-colors cursor-pointer ${
                                editAppId === app.id
                                  ? "bg-[#181817] text-[#EFECE6]"
                                  : "text-[#6F6D68] hover:text-[#181817] hover:bg-[#F2EFE9]"
                              }`}
                              title="Edit domains & events"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setEncAppId((cur) => (cur === app.id ? null : app.id));
                                setEditAppId(null);
                              }}
                              className={`p-1.5 rounded-full transition-colors cursor-pointer ${
                                encAppId === app.id
                                  ? "bg-[#181817] text-[#EFECE6]"
                                  : "text-[#6F6D68] hover:text-[#181817] hover:bg-[#F2EFE9]"
                              }`}
                              title="Manage payload encryption keys"
                            >
                              <Lock className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                requestConfirm({
                                  title: `Rotate API Key for "${app.id}"`,
                                  message:
                                    "Rotating this key immediately revokes the current bearer token. Incoming audit events from this app will fail with 401 until you update MONOLITH_API_KEY in its environment.",
                                  confirmLabel: "Rotate API Key",
                                  variant: "danger",
                                  requireTypedText: app.id,
                                  onConfirm: () => handleRotateKey(app.id),
                                })
                              }
                              disabled={saving}
                              className="p-1.5 rounded-full text-[#6F6D68] hover:text-[#181817] hover:bg-[#F2EFE9] transition-colors cursor-pointer"
                              title="Issue or rotate API key"
                            >
                              <KeyRound className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                requestConfirm({
                                  title: `Remove App "${app.id}"`,
                                  message:
                                    "This unregisters the app and revokes all active API keys. Existing BigQuery rows are preserved, but new events from this app will be rejected.",
                                  confirmLabel: "Remove App",
                                  variant: "danger",
                                  requireTypedText: app.id,
                                  onConfirm: () => handleDeleteApp(app.id),
                                })
                              }
                              disabled={saving}
                              className="p-1.5 rounded-full text-[#8C8982] hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                              title="Remove app"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </>
                        )}
                      </div>
                    </div>

                    {canManage && editAppId === app.id && (
                      <form
                        onSubmit={handleSaveEvents}
                        className="rounded-2xl bg-[#F7F5F0] border border-[#E5E2DA] p-3.5 sm:p-4 space-y-3"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[10px] font-mono font-semibold uppercase tracking-wider text-[#6F6D68]">
                            Domains &amp; Events ({app.id})
                          </span>
                          <span className="text-[11px] font-mono text-[#8C8982]">
                            {Object.keys(editEventsMap).length} domains
                          </span>
                        </div>

                        <div className="space-y-2.5">
                          {Object.entries(editEventsMap).map(([domain, evs]) => (
                            <div
                              key={domain}
                              className="rounded-2xl bg-[#FDFCFA] border border-[#E5E2DA] p-3 space-y-2.5"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <div className="flex items-center gap-2">
                                  <span className="text-xs font-mono font-semibold text-[#181817]">
                                    {domain}
                                  </span>
                                  <span className="text-[10px] font-mono text-[#8C8982]">
                                    {evs.length} event{evs.length === 1 ? "" : "s"}
                                  </span>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => removeDomainFromEditor(domain)}
                                  className="text-[11px] text-[#8C8982] hover:text-rose-600 px-2 py-0.5 rounded-full hover:bg-rose-50 transition-colors cursor-pointer"
                                >
                                  Remove
                                </button>
                              </div>

                              {evs.length > 0 && (
                                <div className="flex flex-wrap gap-1.5">
                                  {evs.map((ev) => (
                                    <span
                                      key={ev}
                                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#F2EFE9] text-[#181817] text-[11px] font-mono"
                                    >
                                      <span>{ev}</span>
                                      <button
                                        type="button"
                                        onClick={() => removeEventFromDomain(domain, ev)}
                                        className="text-[#8C8982] hover:text-rose-600 leading-none cursor-pointer"
                                        title={`Remove ${ev}`}
                                      >
                                        ×
                                      </button>
                                    </span>
                                  ))}
                                </div>
                              )}

                              <div className="flex items-center gap-2">
                                <input
                                  type="text"
                                  value={newEventByDomain[domain] ?? ""}
                                  onChange={(e) =>
                                    setNewEventByDomain((prev) => ({
                                      ...prev,
                                      [domain]: e.target.value,
                                    }))
                                  }
                                  onKeyDown={(e) => {
                                    if (e.key === "Enter") {
                                      e.preventDefault();
                                      addEventToDomain(domain);
                                    }
                                  }}
                                  placeholder="EVENT_1, EVENT_2 (press Enter)"
                                  className="flex-1 min-w-0 px-3 py-1.5 rounded-full bg-[#F7F5F0] border border-[#E5E2DA] text-xs font-mono focus:outline-none focus:border-[#181817]"
                                />
                                <button
                                  type="button"
                                  onClick={() => addEventToDomain(domain)}
                                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[#EFECE6] hover:bg-[#E3E0D8] text-[#181817] text-xs font-medium cursor-pointer shrink-0"
                                >
                                  <Plus className="w-3 h-3" />
                                  <span>Add</span>
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>

                        {/* Add new domain */}
                        <div className="flex items-center gap-2 pt-1">
                          <input
                            type="text"
                            value={newEditDomain}
                            onChange={(e) => setNewEditDomain(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === "Enter") {
                                e.preventDefault();
                                addDomainToEditor();
                              }
                            }}
                            placeholder="Add domain (e.g. billing)"
                            className="flex-1 min-w-0 px-3.5 py-2 rounded-full bg-[#FDFCFA] border border-[#E5E2DA] text-xs font-mono focus:outline-none focus:border-[#181817]"
                          />
                          <button
                            type="button"
                            onClick={addDomainToEditor}
                            className="inline-flex items-center gap-1 px-3.5 py-2 rounded-full bg-[#FDFCFA] border border-[#E5E2DA] hover:bg-[#EFECE6] text-[#181817] text-xs font-medium cursor-pointer shrink-0"
                          >
                            <Plus className="w-3.5 h-3.5" />
                            <span>Add Domain</span>
                          </button>
                        </div>

                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-[#E5E2DA]">
                          <label className="inline-flex items-center gap-2 text-xs text-[#4A4843] cursor-pointer">
                            <input
                              type="checkbox"
                              checked={editReadback}
                              onChange={(e) => setEditReadback(e.target.checked)}
                              className="rounded"
                            />
                            <span>Enable Readback Reports</span>
                          </label>
                          <button
                            type="submit"
                            disabled={saving}
                            className="w-full sm:w-auto px-5 py-2 rounded-full bg-[#181817] text-[#EFECE6] text-xs font-medium cursor-pointer disabled:opacity-50"
                          >
                            Save Events
                          </button>
                        </div>
                      </form>
                    )}

                    {canManage && encAppId === app.id && (
                      <form
                        onSubmit={handleAddEncryptionKey}
                        className="rounded-2xl bg-[#F7F5F0] border border-[#E5E2DA] p-3.5 space-y-2.5"
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-[10px] font-mono font-semibold uppercase tracking-wider text-[#6F6D68]">
                            Payload Encryption Keys ({app.id})
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              const bytes = new Uint8Array(32);
                              crypto.getRandomValues(bytes);
                              const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
                              setEncSecret(hex);
                            }}
                            className="text-[11px] font-medium text-[var(--accent)] hover:underline cursor-pointer"
                          >
                            Generate 32-byte key
                          </button>
                        </div>

                        {app.encryption?.keys?.length ? (
                          <div className="flex flex-wrap gap-1.5">
                            {app.encryption.keys.map((k) => (
                              <span
                                key={k.id}
                                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#FDFCFA] border border-[#E5E2DA] text-[11px] font-mono"
                              >
                                <span>{k.label}</span>
                                <button
                                  type="button"
                                  onClick={() =>
                                    requestConfirm({
                                      title: `Remove Encryption Key "${k.label}"`,
                                      message: `Remove payload encryption key "${k.label}" from "${app.id}"? Payloads encrypted with this key will no longer decrypt in the dashboard.`,
                                      confirmLabel: "Remove Key",
                                      variant: "danger",
                                      onConfirm: () => handleDeleteEncryptionKey(app.id, k.id),
                                    })
                                  }
                                  className="text-[#8C8982] hover:text-rose-600 cursor-pointer"
                                  title="Remove key"
                                >
                                  ×
                                </button>
                              </span>
                            ))}
                          </div>
                        ) : null}

                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                          <input
                            type="text"
                            value={encLabel}
                            onChange={(e) => setEncLabel(e.target.value)}
                            placeholder="Label (prd / uat)"
                            className="px-3 py-1.5 rounded-full bg-[#FDFCFA] border border-[#E5E2DA] text-xs font-mono"
                          />
                          <input
                            type="text"
                            required
                            value={encSecret}
                            onChange={(e) => setEncSecret(e.target.value)}
                            placeholder="App encryption secret"
                            className="sm:col-span-2 px-3 py-1.5 rounded-full bg-[#FDFCFA] border border-[#E5E2DA] text-xs font-mono"
                          />
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                          <input
                            type="text"
                            value={encSalt}
                            onChange={(e) => setEncSalt(e.target.value)}
                            placeholder="HKDF salt (optional)"
                            className="px-3 py-1.5 rounded-full bg-[#FDFCFA] border border-[#E5E2DA] text-xs font-mono"
                          />
                          <input
                            type="text"
                            value={encInfo}
                            onChange={(e) => setEncInfo(e.target.value)}
                            placeholder="HKDF info (optional)"
                            className="px-3 py-1.5 rounded-full bg-[#FDFCFA] border border-[#E5E2DA] text-xs font-mono"
                          />
                          <button
                            type="submit"
                            disabled={saving}
                            className="px-4 py-1.5 rounded-full bg-[#181817] text-[#EFECE6] text-xs font-medium cursor-pointer"
                          >
                            Save Wrapped Key
                          </button>
                        </div>
                      </form>
                    )}
                  </div>
                );
              })}
            </div>

            <form onSubmit={handleAddApp} className="p-4 sm:p-5 border-t border-[#EFECE6] bg-[#F7F5F0]/60 space-y-3">
              <div className="text-[11px] font-mono font-semibold uppercase tracking-wider text-[#8C8982]">
                {isGlobalAdmin ? "Add New App" : "Onboard New App to Your Account"}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <input
                  type="text"
                  required
                  value={newAppId}
                  onChange={(e) => setNewAppId(e.target.value)}
                  placeholder="app-id (e.g. billing-api)"
                  className="px-3.5 py-2 rounded-full bg-[#FDFCFA] border border-[#E5E2DA] text-xs font-mono focus:outline-none focus:border-[#181817]"
                />
                <input
                  type="text"
                  value={newAppName}
                  onChange={(e) => setNewAppName(e.target.value)}
                  placeholder="Display Name"
                  className="px-3.5 py-2 rounded-full bg-[#FDFCFA] border border-[#E5E2DA] text-xs focus:outline-none focus:border-[#181817]"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <input
                  type="text"
                  value={newDomain}
                  onChange={(e) => setNewDomain(e.target.value)}
                  placeholder="Domain (e.g. usage, orders)"
                  className="px-3.5 py-2 rounded-full bg-[#FDFCFA] border border-[#E5E2DA] text-xs font-mono focus:outline-none focus:border-[#181817]"
                />
                <input
                  type="text"
                  value={newEventsCsv}
                  onChange={(e) => setNewEventsCsv(e.target.value)}
                  placeholder="Events CSV (EVENT_CREATED, ...)"
                  className="px-3.5 py-2 rounded-full bg-[#FDFCFA] border border-[#E5E2DA] text-xs font-mono focus:outline-none focus:border-[#181817]"
                />
              </div>
              <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
                <input
                  type="text"
                  value={newAppDesc}
                  onChange={(e) => setNewAppDesc(e.target.value)}
                  placeholder="Short description (optional)"
                  className="flex-1 px-3.5 py-2 rounded-full bg-[#FDFCFA] border border-[#E5E2DA] text-xs focus:outline-none focus:border-[#181817]"
                />
                <label className="inline-flex items-center gap-1.5 text-xs text-[#4A4843] px-1 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={newHasReadback}
                    onChange={(e) => setNewHasReadback(e.target.checked)}
                    className="rounded"
                  />
                  <span>Readback</span>
                </label>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-full bg-[#181817] text-[#EFECE6] text-xs font-medium hover:bg-[#2B2B29] transition-colors disabled:opacity-50 cursor-pointer shrink-0"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add App &amp; Issue Key</span>
                </button>
              </div>
            </form>
          </section>

          {/* Right: Users & Role Assignments */}
          <section className="lg:col-span-7 rounded-2xl sm:rounded-3xl border border-[#E5E2DA] bg-[#FDFCFA] shadow-[0_1px_3px_rgba(24,24,23,0.04)] overflow-hidden">
            <div className="px-4 sm:px-5 py-3.5 border-b border-[#EFECE6] flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Shield className="w-4 h-4 text-[var(--accent)]" />
                <h2 className="text-sm font-semibold">Users &amp; App Roles</h2>
              </div>
              <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-none">
                <button
                  type="button"
                  onClick={() => setSelectedAppFilter("all")}
                  className={`px-3 py-1 rounded-full text-[11px] font-medium cursor-pointer transition-colors ${
                    selectedAppFilter === "all"
                      ? "bg-[#181817] text-[#EFECE6]"
                      : "bg-[#F2EFE9] text-[#6F6D68]"
                  }`}
                >
                  All
                </button>
                {apps.map((a) => (
                  <button
                    key={a.id}
                    type="button"
                    onClick={() => setSelectedAppFilter(a.id)}
                    className={`px-3 py-1 rounded-full text-[11px] font-medium whitespace-nowrap cursor-pointer transition-colors ${
                      selectedAppFilter === a.id
                        ? "bg-[#181817] text-[#EFECE6]"
                        : "bg-[#F2EFE9] text-[#6F6D68]"
                    }`}
                  >
                    {a.id}
                  </button>
                ))}
              </div>
            </div>

            {canManage && (
              <form onSubmit={handleAddUser} className="p-4 sm:p-5 border-b border-[#EFECE6] bg-[#F7F5F0]/60 space-y-3">
                <div className="flex items-center gap-1.5 text-[11px] font-mono font-semibold uppercase tracking-wider text-[#8C8982]">
                  <UserPlus className="w-3.5 h-3.5" />
                  <span>Add User to App</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
                  <input
                    type="email"
                    required
                    value={newEmail}
                    onChange={(e) => setNewEmail(e.target.value)}
                    placeholder="user@example.com"
                    className="sm:col-span-2 px-3.5 py-2 rounded-full bg-[#FDFCFA] border border-[#E5E2DA] text-xs focus:outline-none focus:border-[#181817]"
                  />
                  <select
                    value={newScope}
                    onChange={(e) => setNewScope(e.target.value)}
                    className="px-3.5 py-2 rounded-full bg-[#FDFCFA] border border-[#E5E2DA] text-xs focus:outline-none focus:border-[#181817] cursor-pointer"
                  >
                    {isGlobalAdmin && <option value="all">All Apps (all)</option>}
                    {apps.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.id}
                      </option>
                    ))}
                  </select>
                  <select
                    value={newRole}
                    onChange={(e) => setNewRole(e.target.value as WorkspaceRole)}
                    className="px-3.5 py-2 rounded-full bg-[#FDFCFA] border border-[#E5E2DA] text-xs focus:outline-none focus:border-[#181817] cursor-pointer"
                  >
                    <option value="viewer">Normal Viewer</option>
                    <option value="elevated_viewer">Elevated Viewer</option>
                    <option value="admin">Admin</option>
                  </select>
                  <button
                    type="submit"
                    disabled={saving}
                    className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-full bg-[#181817] text-[#EFECE6] text-xs font-medium hover:bg-[#2B2B29] transition-colors disabled:opacity-50 cursor-pointer shrink-0"
                  >
                    <UserPlus className="w-3.5 h-3.5" />
                    <span>Assign User</span>
                  </button>
                </div>
              </form>
            )}

            <div className="divide-y divide-[#EFECE6]">
              {loading ? (
                <div className="py-12 text-center text-xs text-[#8C8982] font-mono">Loading users…</div>
              ) : filteredUsers.length === 0 ? (
                <div className="py-12 text-center text-xs text-[#8C8982]">
                  No users assigned to this filter yet.
                </div>
              ) : (
                filteredUsers.map((u) => (
                  <div
                    key={u.email}
                    className="px-4 sm:px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-[#181817] truncate">{u.email}</div>
                      <div className="flex flex-wrap items-center gap-1.5 mt-1">
                        <span
                          className={`px-2 py-0.5 rounded-full border text-[10px] font-medium ${ROLE_META[u.role].badgeCls}`}
                        >
                          {ROLE_META[u.role].label}
                        </span>
                        <span className="px-2 py-0.5 rounded-full bg-[#F2EFE9] text-[#4A4843] text-[10px] font-mono">
                          scope: {u.scope}
                        </span>
                      </div>
                    </div>

                    {canManage && (
                      <div className="flex items-center gap-2 shrink-0">
                        <select
                          aria-label={`Scope for ${u.email}`}
                          value={u.scope}
                          onChange={(e) => {
                            const nextScope = e.target.value;
                            if (nextScope === u.scope) return;
                            requestConfirm({
                              title: "Change User Scope",
                              message: `Update "${u.email}" scope from "${u.scope}" to "${nextScope}" (role: ${u.role})?`,
                              confirmLabel: "Update Scope",
                              variant: "default",
                              onConfirm: () => handleUpdateUser(u.email, { scope: nextScope, role: u.role }),
                            });
                          }}
                          disabled={saving}
                          className="px-3 py-1.5 rounded-full bg-[#F7F5F0] border border-[#E5E2DA] text-xs cursor-pointer"
                        >
                          {isGlobalAdmin && <option value="all">all</option>}
                          {apps.map((a) => (
                            <option key={a.id} value={a.id}>
                              {a.id}
                            </option>
                          ))}
                        </select>
                        <select
                          aria-label={`Role for ${u.email}`}
                          value={u.role}
                          onChange={(e) => {
                            const nextRole = e.target.value as WorkspaceRole;
                            if (nextRole === u.role) return;
                            requestConfirm({
                              title: "Change User Role",
                              message: `Update "${u.email}" role from "${u.role}" to "${nextRole}" (scope: ${u.scope})?`,
                              confirmLabel: "Update Role",
                              variant: "default",
                              onConfirm: () =>
                                handleUpdateUser(u.email, {
                                  scope: u.scope,
                                  role: nextRole,
                                }),
                            });
                          }}
                          disabled={saving}
                          className="px-3 py-1.5 rounded-full bg-[#F7F5F0] border border-[#E5E2DA] text-xs cursor-pointer"
                        >
                          <option value="viewer">viewer (normal)</option>
                          <option value="elevated_viewer">elevated_viewer</option>
                          <option value="admin">admin</option>
                        </select>
                        <button
                          type="button"
                          onClick={() =>
                            requestConfirm({
                              title: "Remove User Access",
                              message: `Revoke Monolith dashboard access for "${u.email}"? They will no longer be able to view audit logs or run reports.`,
                              confirmLabel: "Remove User",
                              variant: "danger",
                              onConfirm: () => handleRemoveUser(u.email),
                            })
                          }
                          disabled={saving}
                          className="p-1.5 rounded-full text-[#8C8982] hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                          title="Remove user"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          </section>
        </div>
        </>
        )}
      </main>

      {confirmAction && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#181817]/40 backdrop-blur-[2px] p-0 sm:p-4"
          onClick={() => {
            if (!confirming) {
              setConfirmAction(null);
              setConfirmInput("");
            }
          }}
        >
          <form
            onSubmit={executeConfirm}
            onClick={(e) => e.stopPropagation()}
            className="w-full sm:max-w-md rounded-t-3xl sm:rounded-2xl bg-[#FDFCFA] border border-[#E5E2DA] shadow-2xl p-5 sm:p-6 space-y-4"
          >
            <div className="flex items-start gap-3">
              <div
                className={`p-2 rounded-full shrink-0 ${
                  confirmAction.variant === "danger"
                    ? "bg-rose-50 text-rose-600 border border-rose-200"
                    : "bg-[#F2EFE9] text-[#181817] border border-[#E5E2DA]"
                }`}
              >
                <AlertTriangle className="w-4 h-4" />
              </div>
              <div className="min-w-0 space-y-1">
                <h3 className="text-sm font-semibold text-[#181817]">{confirmAction.title}</h3>
                <p className="text-xs text-[#6F6D68] leading-relaxed">{confirmAction.message}</p>
              </div>
            </div>

            {confirmAction.requireTypedText && (
              <div className="space-y-1.5">
                <label className="block text-[11px] font-mono text-[#4A4843]">
                  Type <span className="font-bold text-[#181817]">{confirmAction.requireTypedText}</span> to confirm
                </label>
                <input
                  type="text"
                  autoFocus
                  value={confirmInput}
                  onChange={(e) => setConfirmInput(e.target.value)}
                  placeholder={confirmAction.requireTypedText}
                  className="w-full px-3.5 py-2 rounded-full bg-[#F7F5F0] border border-[#E5E2DA] text-xs font-mono focus:outline-none focus:border-[#181817]"
                />
              </div>
            )}

            <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-1">
              <button
                type="button"
                disabled={confirming}
                onClick={() => {
                  setConfirmAction(null);
                  setConfirmInput("");
                }}
                className="w-full sm:w-auto px-4 py-2 rounded-full border border-[#E5E2DA] bg-[#FDFCFA] text-xs font-medium text-[#4A4843] hover:bg-[#F2EFE9] cursor-pointer disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={
                  confirming ||
                  (Boolean(confirmAction.requireTypedText) &&
                    confirmInput.trim() !== confirmAction.requireTypedText)
                }
                className={`w-full sm:w-auto px-5 py-2 rounded-full text-xs font-medium cursor-pointer disabled:opacity-40 transition-colors ${
                  confirmAction.variant === "danger"
                    ? "bg-rose-600 text-white hover:bg-rose-700"
                    : "bg-[#181817] text-[#EFECE6] hover:bg-[#2B2B29]"
                }`}
              >
                {confirming ? "Working..." : confirmAction.confirmLabel}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
