"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  RefreshCw,
  Search,
  X,
  ChevronRight,
  Database,
  AlertTriangle,
  Filter,
  SlidersHorizontal,
  ShieldAlert,
  Eye,
  EyeOff,
  Lock,
  Download,
} from "lucide-react";
import { WorkspaceHeader } from "@/components/WorkspaceHeader";

export interface AuditLogEntry {
  domain: string | null;
  eventId: string | null;
  sourceApp: string | null;
  userId: string | null;
  eventType: string | null;
  action: string | null;
  entityId: string | null;
  itemCount: number | null;
  occurredAt: string | null;
  receivedAt: string | null;
  payload?: Record<string, unknown> | string | null;
}

interface AuditLogPage {
  scope: string;
  count: number;
  results: AuditLogEntry[];
  nextBefore?: string | null;
}

const PAGE_SIZE = 100;

const DEFAULT_APPS = ["chayakudikanpooyalo", "continuum-home", "monolith-api", "monolith-dashboard"];
const DEFAULT_DOMAINS = ["account", "expenses", "investments", "subscriptions", "usage", "watchlist"];
const DEFAULT_EVENT_TYPES = [
  "EXPENSE_CREATED",
  "EXPENSE_UPDATED",
  "EXPENSE_DELETED",
  "SALARY_UPDATED",
  "SALARY_LOGGED",
  "WATCHLIST_ADDED",
  "WATCHLIST_UPDATED",
  "WATCHLIST_REMOVED",
  "INVESTMENT_CREATED",
  "INVESTMENT_UPDATED",
  "INVESTMENT_DELETED",
  "SUBSCRIPTION_CREATED",
  "SUBSCRIPTION_UPDATED",
  "SUBSCRIPTION_DELETED",
  "USER_CREATED",
  "USER_DELETED",
  "REPORT_RUN",
  "MCP_QUERY",
  "WORKSPACE_SIGNIN",
];

interface Filters {
  sourceApp: string;
  domain: string;
  eventType: string;
  userId: string;
  from: string;
}

const EMPTY_FILTERS: Filters = { sourceApp: "", domain: "", eventType: "", userId: "", from: "" };

export function AuditStreamDashboard() {
  const [rawEntries, setRawEntries] = useState<AuditLogEntry[]>([]);
  const [userScope, setUserScope] = useState<string>("");
  const [cursor, setCursor] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<AuditLogEntry | null>(null);
  const [mobileFilterOpen, setMobileFilterOpen] = useState(false);
  const [live, setLive] = useState(false);
  const [actionPreset, setActionPreset] = useState<"" | "CREATE" | "UPDATE" | "DELETE">("");

  const [filters, setFilters] = useState<Filters>(EMPTY_FILTERS);

  // App, Domain, and Event Type dropdown options derived from rawEntries + defaults
  const appOptions = useMemo(() => {
    const set = new Set([...DEFAULT_APPS]);
    rawEntries.forEach((e) => { if (e.sourceApp) set.add(e.sourceApp); });
    return Array.from(set).sort();
  }, [rawEntries]);

  const domainOptions = useMemo(() => {
    const set = new Set([...DEFAULT_DOMAINS]);
    rawEntries.forEach((e) => { if (e.domain) set.add(e.domain); });
    return Array.from(set).sort();
  }, [rawEntries]);

  const eventTypeOptions = useMemo(() => {
    const set = new Set([...DEFAULT_EVENT_TYPES]);
    rawEntries.forEach((e) => { if (e.eventType) set.add(e.eventType); });
    return Array.from(set).sort();
  }, [rawEntries]);

  // Instant client-side filtering on cached/loaded entries
  const filteredEntries = useMemo(() => {
    return rawEntries.filter((e) => {
      if (e.userId?.trim().toLowerCase() === "user_123" && filters.userId.trim().toLowerCase() !== "user_123") {
        return false;
      }
      if (actionPreset) {
        const act = (e.action ?? e.eventType ?? "").toUpperCase();
        if (actionPreset === "DELETE") {
          if (!act.includes("DELETE") && !act.includes("REMOVE")) return false;
        } else if (!act.includes(actionPreset)) {
          return false;
        }
      }
      if (filters.sourceApp.trim()) {
        if (!e.sourceApp || e.sourceApp.toLowerCase() !== filters.sourceApp.trim().toLowerCase()) {
          return false;
        }
      }
      if (filters.domain.trim()) {
        if (!e.domain || e.domain.toLowerCase() !== filters.domain.trim().toLowerCase()) {
          return false;
        }
      }
      if (filters.eventType.trim()) {
        if (!e.eventType || e.eventType.toLowerCase() !== filters.eventType.trim().toLowerCase()) {
          return false;
        }
      }
      if (filters.userId.trim()) {
        if (!e.userId || !e.userId.toLowerCase().includes(filters.userId.trim().toLowerCase())) {
          return false;
        }
      }
      if (filters.from.trim()) {
        if (!e.occurredAt) return false;
        const fromTime = new Date(filters.from.trim()).getTime();
        const eventTime = new Date(e.occurredAt).getTime();
        if (!isNaN(fromTime) && !isNaN(eventTime) && eventTime < fromTime) {
          return false;
        }
      }
      return true;
    });
  }, [rawEntries, filters, actionPreset]);

  const buildUrl = useCallback((activeFilters: Filters, before: string | null, isRefresh = false) => {
    const params = new URLSearchParams();
    if (activeFilters.sourceApp.trim()) params.set("sourceApp", activeFilters.sourceApp.trim());
    if (activeFilters.domain.trim()) params.set("domain", activeFilters.domain.trim());
    if (activeFilters.eventType.trim()) params.set("eventType", activeFilters.eventType.trim());
    if (activeFilters.userId.trim()) params.set("userId", activeFilters.userId.trim());
    if (activeFilters.from.trim()) params.set("from", activeFilters.from.trim());
    params.set("limit", String(PAGE_SIZE));
    if (before) params.set("before", before);
    if (isRefresh) params.set("refresh", "true");
    return `/api/audit/logs?${params.toString()}`;
  }, []);

  const load = useCallback(
    async (activeFilters: Filters, mode: "replace" | "append", isRefresh = false) => {
      if (mode === "replace") setLoading(true);
      else setLoadingMore(true);
      setError(null);

      // 30s Client-side sessionStorage cache for initial default load
      const isInitialDefault =
        mode === "replace" &&
        !isRefresh &&
        !Object.values(activeFilters).some((v) => v.trim() !== "");

      const CACHE_KEY = "monolith_initial_audit_log_cache";
      if (isInitialDefault) {
        try {
          const cachedRaw = sessionStorage.getItem(CACHE_KEY);
          if (cachedRaw) {
            const { timestamp, page } = JSON.parse(cachedRaw);
            if (Date.now() - timestamp < 30000 && page && Array.isArray(page.results)) {
              if (page.scope) setUserScope(page.scope);
              setCursor(page.nextBefore ?? null);
              setRawEntries(page.results);
              setLoading(false);
              setLoadingMore(false);
              return;
            }
          }
        } catch {
          // ignore cache read errors
        }
      }

      try {
        const before = mode === "append" ? cursor : null;
        const res = await fetch(buildUrl(activeFilters, before, isRefresh));
        const raw = await res.text();
        const data = raw ? (JSON.parse(raw) as AuditLogPage & { error?: string; message?: string }) : null;

        if (!res.ok || !data) {
          throw new Error(data?.message || data?.error || `Request failed (HTTP ${res.status})`);
        }

        // Only set userScope on default initial load so filtering by sourceApp doesn't overwrite account scope
        if (isInitialDefault || !userScope) {
          setUserScope(data.scope ?? "");
        }
        setCursor(data.nextBefore ?? null);
        setRawEntries((prev) => (mode === "append" ? [...prev, ...data.results] : data.results));

        if (isInitialDefault) {
          try {
            sessionStorage.setItem(
              CACHE_KEY,
              JSON.stringify({ timestamp: Date.now(), page: data })
            );
          } catch {
            // ignore cache write errors
          }
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to load audit log");
        if (mode === "replace") setRawEntries([]);
      } finally {
        setLoading(false);
        setLoadingMore(false);
      }
    },
    [buildUrl, cursor, userScope]
  );

  useEffect(() => {
    load(EMPTY_FILTERS, "replace");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!live) return;
    const id = window.setInterval(() => {
      load(filters, "replace", true);
    }, 15000);
    return () => window.clearInterval(id);
  }, [live, filters, load]);

  const handleQueryServer = () => {
    setCursor(null);
    setMobileFilterOpen(false);
    load(filters, "replace");
  };

  const resetFilters = () => {
    setFilters(EMPTY_FILTERS);
    setActionPreset("");
    setMobileFilterOpen(false);
  };

  const hasActiveFilters = useMemo(
    () => actionPreset !== "" || Object.values(filters).some((v) => v.trim() !== ""),
    [actionPreset, filters]
  );

  // Activity pulse buckets (by day) + domain breakdown for desktop overview
  const activityBuckets = useMemo(() => {
    const counts = new Map<string, number>();
    for (const e of filteredEntries) {
      if (!e.occurredAt) continue;
      const d = new Date(e.occurredAt);
      if (Number.isNaN(d.getTime())) continue;
      const key = d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    const entries = Array.from(counts.entries()).slice(0, 12).reverse();
    const max = Math.max(1, ...entries.map(([, c]) => c));
    return entries.map(([label, count]) => ({ label, count, pct: Math.max(12, Math.round((count / max) * 100)) }));
  }, [filteredEntries]);

  const domainBreakdown = useMemo(() => {
    const counts = new Map<string, number>();
    for (const e of filteredEntries) {
      const key = e.domain || "other";
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6);
  }, [filteredEntries]);

  // Lock Source App selector only if user's account scope itself is restricted to a single non-'all' app
  const isAccountScopeLocked = userScope !== "" && userScope.toLowerCase() !== "all";

  return (
    <div className="min-h-screen flex flex-col font-sans bg-[var(--bg-primary)] text-[var(--text-primary)]">
      <WorkspaceHeader
        actions={
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setLive((v) => !v)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full border shadow-xs text-xs font-medium transition-colors cursor-pointer ${
                live
                  ? "bg-[#181817] text-[#EFECE6] border-[#181817]"
                  : "bg-[#FDFCFA] text-[#6F6D68] border-[#E5E2DA] hover:text-[#181817]"
              }`}
              title="Auto-refresh every 15 seconds"
            >
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  live ? "bg-[var(--accent)] animate-pulse" : "bg-[#A8A59E]"
                }`}
              />
              <span>{live ? "Live · 15s" : "Live"}</span>
            </button>
            <button
              onClick={() => load(filters, "replace", true)}
              disabled={loading}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#FDFCFA] border border-[#E5E2DA] shadow-xs text-xs font-medium text-[var(--text-primary)] hover:bg-[#F7F5F0] transition-colors disabled:opacity-50 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
              <span className="hidden sm:inline">Refresh</span>
            </button>
          </div>
        }
      />

      <main className="flex-1 max-w-[1750px] w-full mx-auto px-3.5 sm:px-6 lg:px-8 pt-4 sm:pt-6 pb-24 sm:pb-10 space-y-4 sm:space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#E6E2D9]/80 text-[10px] font-mono font-semibold uppercase tracking-[0.12em] text-[var(--text-secondary)]">
              <span className="w-1.5 h-1.5 rounded-full bg-[var(--accent)]" />
              <span>Audit Stream</span>
            </div>
            <h1 className="text-xl sm:text-2xl font-semibold tracking-[-0.02em] text-[var(--text-primary)]">
              Domain Event Ledger
            </h1>
            <p className="text-xs text-[var(--text-secondary)]">
              Live telemetry from <code className="font-mono text-[11px] text-[var(--text-primary)]">monolith-api</code> · scope{" "}
              <span className="font-mono font-semibold text-[var(--text-primary)]">{userScope || "all"}</span>
            </p>
          </div>

          <div className="flex items-center gap-2">
            {filteredEntries.length > 0 && (
              <button
                type="button"
                onClick={() =>
                  triggerDownload(
                    `monolith-audit-${new Date().toISOString().slice(0, 10)}.csv`,
                    toCsv(filteredEntries),
                    "text/csv;charset=utf-8"
                  )
                }
                className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#FDFCFA] border border-[#E5E2DA] shadow-xs hover:bg-[#F7F5F0] text-xs font-medium text-[var(--text-primary)] transition-colors cursor-pointer"
              >
                <Download className="w-3.5 h-3.5 text-[#6F6D68]" />
                <span>Export</span>
              </button>
            )}

            {/* Mobile Filter Toggle Button */}
            <button
              onClick={() => setMobileFilterOpen((v) => !v)}
              className={`lg:hidden flex items-center gap-1.5 px-3.5 py-1.5 rounded-full border shadow-xs text-xs font-medium transition-colors cursor-pointer ${
                mobileFilterOpen || hasActiveFilters
                  ? "bg-[#181817] text-[#EFECE6] border-[#181817]"
                  : "bg-[#FDFCFA] text-[var(--text-primary)] border-[#E5E2DA]"
              }`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>Filters{hasActiveFilters ? " •" : ""}</span>
            </button>
          </div>
        </div>

        {/* Telemetry Summary Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3">
          <div className="rounded-2xl bg-[#FDFCFA] border border-[#E5E2DA] p-3.5 sm:p-4 shadow-[0_1px_2px_rgba(24,24,23,0.03)] space-y-1">
            <div className="text-[10px] font-mono font-medium uppercase tracking-[0.12em] text-[#8C8982]">
              Events Shown
            </div>
            <div className="text-xl sm:text-2xl font-semibold tracking-tight tabular-nums text-[var(--text-primary)]">
              {filteredEntries.length}
              <span className="text-xs font-mono font-normal text-[#8C8982] ml-1.5">
                / {rawEntries.length}
              </span>
            </div>
            {filters.userId.trim().toLowerCase() !== "user_123" &&
              rawEntries.some((e) => e.userId?.trim().toLowerCase() === "user_123") && (
                <div className="text-[10px] font-mono text-[#8C8982]">
                  Test accounts hidden
                </div>
              )}
          </div>
          <div className="rounded-2xl bg-[#FDFCFA] border border-[#E5E2DA] p-3.5 sm:p-4 shadow-[0_1px_2px_rgba(24,24,23,0.03)] space-y-1">
            <div className="text-[10px] font-mono font-medium uppercase tracking-[0.12em] text-[#8C8982]">
              Active Apps
            </div>
            <div className="text-xl sm:text-2xl font-semibold tracking-tight tabular-nums text-[var(--text-primary)]">
              {new Set(filteredEntries.map((e) => e.sourceApp).filter(Boolean)).size}
            </div>
          </div>
          <div className="rounded-2xl bg-[#FDFCFA] border border-[#E5E2DA] p-3.5 sm:p-4 shadow-[0_1px_2px_rgba(24,24,23,0.03)] space-y-1">
            <div className="text-[10px] font-mono font-medium uppercase tracking-[0.12em] text-[#8C8982]">
              Domains
            </div>
            <div className="text-xl sm:text-2xl font-semibold tracking-tight tabular-nums text-[var(--text-primary)]">
              {new Set(filteredEntries.map((e) => e.domain).filter(Boolean)).size}
            </div>
          </div>
          <div className="rounded-2xl bg-[#FDFCFA] border border-[#E5E2DA] p-3.5 sm:p-4 shadow-[0_1px_2px_rgba(24,24,23,0.03)] space-y-1">
            <div className="text-[10px] font-mono font-medium uppercase tracking-[0.12em] text-[#8C8982]">
              Latest Event
            </div>
            <div className="text-xs sm:text-sm font-medium text-[var(--text-primary)] pt-1 truncate tabular-nums">
              {filteredEntries[0]?.occurredAt ? formatTs(filteredEntries[0].occurredAt) : "—"}
            </div>
          </div>
        </div>

        {/* Activity Pulse & Quick Presets */}
        <div className="grid grid-cols-1 lg:grid-cols-[1.4fr_1fr] gap-3">
          <div className="rounded-2xl bg-[#FDFCFA] border border-[#E5E2DA] p-4 shadow-[0_1px_2px_rgba(24,24,23,0.03)] flex flex-col justify-between gap-3">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-mono font-semibold uppercase tracking-[0.12em] text-[#8C8982]">
                Activity Pulse
              </span>
              <span className="text-[11px] font-mono text-[#8C8982]">
                {activityBuckets.length > 0 ? `${activityBuckets.length} active days` : "No activity"}
              </span>
            </div>
            {activityBuckets.length > 0 ? (
              <div className="flex items-end gap-1.5 h-16 pt-1">
                {activityBuckets.map((b, idx) => {
                  const isLatest = idx === activityBuckets.length - 1;
                  return (
                    <div
                      key={b.label}
                      title={`${b.label}: ${b.count} events`}
                      className="flex-1 flex flex-col items-center justify-end h-full gap-1 min-w-0"
                    >
                      <div
                        style={{ height: `${b.pct}%` }}
                        className={`w-full max-w-[36px] rounded-t-md transition-all ${
                          isLatest ? "bg-[var(--accent)]" : "bg-[#181817]/85 hover:bg-[#181817]"
                        }`}
                      />
                      <span className="text-[9px] font-mono text-[#8C8982] truncate w-full text-center">
                        {b.label}
                      </span>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="h-16 flex items-center text-xs text-[#8C8982]">No events to chart.</div>
            )}
          </div>

          <div className="rounded-2xl bg-[#FDFCFA] border border-[#E5E2DA] p-4 shadow-[0_1px_2px_rgba(24,24,23,0.03)] flex flex-col justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { key: "", label: "All Actions" },
                  { key: "CREATE", label: "Creates" },
                  { key: "UPDATE", label: "Updates" },
                  { key: "DELETE", label: "Deletes" },
                ] as const
              ).map((p) => (
                <button
                  key={p.label}
                  type="button"
                  onClick={() => setActionPreset(p.key)}
                  className={`px-3 py-1 rounded-full text-xs font-medium transition-colors cursor-pointer ${
                    actionPreset === p.key
                      ? "bg-[#181817] text-[#EFECE6]"
                      : "bg-[#F2EFE9] text-[#4A4843] hover:bg-[#E6E2D9]"
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {domainBreakdown.map(([domain, count]) => (
                <button
                  key={domain}
                  type="button"
                  onClick={() =>
                    setFilters((f) => ({ ...f, domain: f.domain === domain ? "" : domain }))
                  }
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-mono transition-colors cursor-pointer ${
                    filters.domain === domain
                      ? "bg-[var(--accent)] text-white"
                      : "bg-[#F7F5F0] border border-[#E5E2DA] text-[#4A4843] hover:border-[#181817]"
                  }`}
                >
                  <span>{domain}</span>
                  <span className="opacity-70">{count}</span>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Filters Panel (Always open on lg, collapsible on mobile) */}
        <div
          className={`rounded-2xl sm:rounded-3xl border border-[#E5E2DA] bg-[#FDFCFA] shadow-[0_1px_3px_rgba(24,24,23,0.04)] ${
            mobileFilterOpen ? "block" : "hidden lg:block"
          }`}
        >
          <div className="flex items-center justify-between px-4 py-3 border-b border-[#EFECE6] text-[11px] font-mono font-semibold uppercase tracking-widest text-[#8C8982]">
            <div className="flex items-center gap-2">
              <Filter className="w-3.5 h-3.5" />
              <span>Filters</span>
            </div>
            {hasActiveFilters && (
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-[var(--accent)]/10 text-[var(--accent)] font-medium">
                Active
              </span>
            )}
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleQueryServer();
            }}
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 p-4">
              {!isAccountScopeLocked ? (
                <FilterSelectField
                  label="Source App"
                  value={filters.sourceApp}
                  options={appOptions}
                  allLabel="All Apps"
                  onChange={(v) => setFilters((d) => ({ ...d, sourceApp: v }))}
                />
              ) : (
                <div className="flex flex-col gap-1">
                  <span className="text-[10px] font-mono font-semibold uppercase tracking-wider text-[#8C8982] px-1">
                    Source App
                  </span>
                  <div className="px-3.5 py-2 rounded-full bg-[#F2EFE9] border border-[#E5E2DA] text-xs font-mono text-[#6F6D68]">
                    {userScope} (Locked)
                  </div>
                </div>
              )}
              <FilterSelectField
                label="Domain"
                value={filters.domain}
                options={domainOptions}
                allLabel="All Domains"
                onChange={(v) => setFilters((d) => ({ ...d, domain: v }))}
              />
              <FilterSelectField
                label="Event Type"
                value={filters.eventType}
                options={eventTypeOptions}
                allLabel="All Event Types"
                onChange={(v) => setFilters((d) => ({ ...d, eventType: v }))}
              />
              <FilterField
                label="User ID"
                value={filters.userId}
                onChange={(v) => setFilters((d) => ({ ...d, userId: v }))}
                placeholder="usr_1"
              />
              <FilterField
                label="From"
                value={filters.from}
                onChange={(v) => setFilters((d) => ({ ...d, from: v }))}
                placeholder="2026-08-01T00:00:00Z"
              />
            </div>
            <div className="flex flex-wrap items-center gap-2.5 px-4 pb-4">
              <button
                type="submit"
                className="flex items-center gap-2 px-4 py-2 rounded-full bg-[#181817] text-[#EFECE6] text-xs font-medium hover:bg-[#2B2B29] transition-colors cursor-pointer"
              >
                <Search className="w-3.5 h-3.5" />
                <span>Fetch from Server</span>
                <span className="w-1.5 h-1.5 rounded-full bg-[var(--accent)]" />
              </button>
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={resetFilters}
                  className="px-3.5 py-2 rounded-full bg-[#F2EFE9] text-xs font-medium text-[#181817] hover:bg-[#E5E2DA] transition-colors cursor-pointer"
                >
                  Clear
                </button>
              )}
              <span className="ml-auto text-[11px] font-mono text-[#8C8982]">
                {filteredEntries.length} / {rawEntries.length} shown
                {cursor ? " · more available" : ""}
              </span>
            </div>
          </form>
        </div>

        {error && (
          <div className="flex items-start gap-2 rounded-2xl border border-[var(--accent)]/40 bg-[var(--accent)]/10 px-4 py-3 text-xs">
            <AlertTriangle className="w-4 h-4 text-[var(--accent)] shrink-0 mt-0.5" />
            <span className="font-mono break-all">{error}</span>
          </div>
        )}

        {/* Audit Log Entries View */}
        <div className="rounded-2xl sm:rounded-3xl border border-[#E5E2DA] bg-[#FDFCFA] shadow-[0_1px_3px_rgba(24,24,23,0.04)] overflow-hidden">
          {loading ? (
            <div className="py-16 text-center text-xs text-[var(--text-secondary)] font-mono">
              <RefreshCw className="w-4 h-4 animate-spin inline mr-2" />
              Loading audit log…
            </div>
          ) : filteredEntries.length === 0 ? (
            <div className="py-16 text-center text-xs text-[var(--text-secondary)] font-sans">
              No events match these filters.
            </div>
          ) : (
            <>
              {/* Desktop Table View (hidden on mobile) */}
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-dashed border-[var(--border-dashed)] bg-[var(--bg-primary)]/50 text-[10px] font-mono font-semibold uppercase tracking-[0.14em] text-[var(--text-secondary)]">
                    <tr>
                      <th className="py-3 px-4">Occurred</th>
                      <th className="py-3 px-4">Event Type</th>
                      <th className="py-3 px-4">Action</th>
                      <th className="py-3 px-4">Source App</th>
                      <th className="py-3 px-4">Domain</th>
                      <th className="py-3 px-4">User</th>
                      <th className="py-3 px-4">Entity</th>
                      <th className="py-3 px-4 text-right">Inspect</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-subtle)] font-mono">
                    {filteredEntries.map((entry, i) => {
                      const actionUpper = (entry.action ?? "").toUpperCase();
                      const actionDot =
                        actionUpper.includes("DELETE") || actionUpper.includes("REMOVE")
                          ? "bg-red-500"
                          : actionUpper.includes("UPDATE")
                            ? "bg-amber-500"
                            : "bg-emerald-600";
                      return (
                        <tr
                          key={entry.eventId ?? `${entry.occurredAt}-${i}`}
                          onClick={() => setSelected(entry)}
                          className="hover:bg-[var(--bg-primary)]/80 cursor-pointer transition-colors group"
                        >
                          <td className="py-2.5 px-4 text-[var(--text-secondary)] whitespace-nowrap tabular-nums">
                            {formatTs(entry.occurredAt)}
                          </td>
                          <td className="py-2.5 px-4 font-semibold text-[var(--text-primary)] group-hover:text-[var(--accent)] transition-colors">
                            {entry.eventType ?? "—"}
                          </td>
                          <td className="py-2.5 px-4">
                            <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-[3px] bg-[var(--bg-primary)] border border-[var(--border-subtle)] text-[10px] text-[var(--text-primary)]">
                              <span className={`w-1.5 h-1.5 rounded-full ${actionDot}`} />
                              {entry.action ?? "—"}
                            </span>
                          </td>
                          <td className="py-2.5 px-4">
                            <span className="px-2 py-0.5 rounded-[3px] bg-[var(--bg-surface)] text-[10px] font-medium text-[var(--text-primary)]">
                              {entry.sourceApp ?? "—"}
                            </span>
                          </td>
                          <td className="py-2.5 px-4 text-[var(--text-secondary)]">{entry.domain ?? "—"}</td>
                          <td className="py-2.5 px-4 text-[var(--text-secondary)] max-w-[160px] truncate">{entry.userId ?? "—"}</td>
                          <td className="py-2.5 px-4 text-[var(--text-secondary)] max-w-[180px] truncate">
                            {entry.entityId ?? "—"}
                            {entry.itemCount && entry.itemCount > 1 ? ` ×${entry.itemCount}` : ""}
                          </td>
                          <td className="py-2.5 px-4 text-right">
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-[3px] text-[10px] font-semibold uppercase tracking-wider text-[var(--text-secondary)] group-hover:bg-[#181817] group-hover:text-[#EFECE6] transition-colors">
                              <span>View</span>
                              <ChevronRight className="w-3 h-3" />
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Responsive Mobile Cards View (shown only on mobile) */}
              <div className="md:hidden divide-y divide-[#EFECE6]">
                {filteredEntries.map((entry, i) => {
                  const actionUpper = (entry.action ?? "").toUpperCase();
                  const actionPillCls =
                    actionUpper.includes("DELETE") || actionUpper.includes("REMOVE")
                      ? "bg-rose-50 text-rose-700 border-rose-200/80"
                      : actionUpper.includes("UPDATE")
                        ? "bg-amber-50 text-amber-700 border-amber-200/80"
                        : "bg-emerald-50 text-emerald-700 border-emerald-200/80";
                  return (
                    <div
                      key={entry.eventId ?? `${entry.occurredAt}-${i}`}
                      onClick={() => setSelected(entry)}
                      className="px-4 py-3.5 space-y-1.5 hover:bg-[#F7F5F0]/70 active:bg-[#F2EFE9] cursor-pointer transition-colors"
                    >
                      <div className="flex items-center justify-between gap-3">
                        <span className="font-medium text-[14px] text-[#181817] truncate">
                          {entry.eventType ?? "—"}
                        </span>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <span className="text-[12px] font-medium text-[#181817] tabular-nums">
                            {formatTs(entry.occurredAt)}
                          </span>
                          <ChevronRight className="w-4 h-4 text-[#A8A59E]" />
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5">
                        {entry.action && (
                          <span
                            className={`px-2 py-0.5 rounded-full border text-[10px] font-medium ${actionPillCls}`}
                          >
                            {entry.action}
                          </span>
                        )}
                        {entry.sourceApp && (
                          <span className="px-2 py-0.5 rounded-full bg-[#F2EFE9] text-[#4A4843] text-[10px] font-medium">
                            {entry.sourceApp}
                          </span>
                        )}
                      </div>

                      <div className="text-[11px] font-mono uppercase tracking-wider text-[#8C8982] truncate">
                        {[entry.domain, entry.userId].filter(Boolean).join(" · ") || "—"}
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}

          {cursor && !loading && (
            <div className="border-t border-[#EFECE6] p-3.5 text-center">
              <button
                onClick={() => load(filters, "append")}
                disabled={loadingMore}
                className="px-5 py-2 rounded-full bg-[#F7F5F0] border border-[#E5E2DA] text-xs font-medium text-[#181817] hover:bg-[#EFECE6] transition-colors disabled:opacity-50 cursor-pointer"
              >
                {loadingMore ? "Loading…" : "Load more"}
              </button>
            </div>
          )}
        </div>
      </main>

      {selected && <DetailModal entry={selected} onClose={() => setSelected(null)} />}
    </div>
  );
}

function FilterField({
  label,
  value,
  onChange,
  placeholder,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
}) {
  return (
    <label className="flex flex-col gap-1">
      <span className="text-[10px] font-mono font-semibold uppercase tracking-wider text-[#8C8982] px-1">
        {label}
      </span>
      <input
        type="text"
        value={value}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        className="px-3.5 py-2 rounded-full bg-[#F7F5F0] border border-[#E5E2DA] text-xs font-sans placeholder:text-[#A8A59E] focus:outline-none focus:border-[#181817] focus:bg-white transition-colors w-full"
      />
    </label>
  );
}

function FilterSelectField({
  label,
  value,
  options,
  allLabel,
  onChange,
}: {
  label: string;
  value: string;
  options: string[];
  allLabel: string;
  onChange: (v: string) => void;
}) {
  return (
    <label className="flex flex-col gap-1">
      <span className="text-[10px] font-mono font-semibold uppercase tracking-wider text-[#8C8982] px-1">
        {label}
      </span>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="px-3.5 py-2 rounded-full bg-[#F7F5F0] border border-[#E5E2DA] text-xs font-sans focus:outline-none focus:border-[#181817] focus:bg-white transition-colors w-full cursor-pointer"
      >
        <option value="">{allLabel}</option>
        {options.map((opt) => (
          <option key={opt} value={opt}>
            {opt}
          </option>
        ))}
      </select>
    </label>
  );
}

function DetailModal({ entry, onClose }: { entry: AuditLogEntry; onClose: () => void }) {
  return (
    <div
      className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="bg-[#FDFCFA] border border-[#E5E2DA] rounded-t-3xl sm:rounded-2xl max-w-2xl w-full max-h-[88vh] flex flex-col shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="w-10 h-1 rounded-full bg-[#DCD8CE] mx-auto mt-2.5 sm:hidden shrink-0" />
        {/* Sticky Header */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-[#EFECE6] sticky top-0 bg-[#FDFCFA] z-10 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <Database className="w-4 h-4 text-[var(--accent)] shrink-0" />
            <span className="font-semibold text-sm text-[var(--text-primary)] truncate">
              {entry.eventType ?? "EVENT_DETAILS"}
            </span>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-full hover:bg-[#F2EFE9] transition-colors cursor-pointer shrink-0 text-[#6F6D68] hover:text-[#181817]"
            title="Close modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="p-4 sm:p-5 space-y-4 text-xs font-mono overflow-y-auto">
          {/* Metadata 2-Column Grid */}
          <div className="grid grid-cols-2 gap-x-4 gap-y-3">
            <div className="col-span-2 sm:col-span-1">
              <Field label="Event ID" value={entry.eventId} />
            </div>
            <div className="col-span-2 sm:col-span-1">
              <Field label="Source App" value={entry.sourceApp} />
            </div>
            <div>
              <Field label="Domain" value={entry.domain} />
            </div>
            <div>
              <Field label="Action" value={entry.action} />
            </div>
            <div className="col-span-2 sm:col-span-1">
              <Field label="User ID" value={entry.userId} />
            </div>
            <div className="col-span-2 sm:col-span-1">
              <Field label="Entity ID" value={entry.entityId} />
            </div>
            <div>
              <Field label="Item Count" value={entry.itemCount != null ? String(entry.itemCount) : null} />
            </div>
            <div>
              <Field label="Occurred At" value={entry.occurredAt} />
            </div>
            <div className="col-span-2 sm:col-span-1">
              <Field label="Received At" value={entry.receivedAt} />
            </div>
          </div>

          {/* Sensitive Payload Container */}
          <CleanPayloadView payload={entry.payload} />
        </div>
      </div>
    </div>
  );
}

function CleanPayloadView({ payload }: { payload?: Record<string, unknown> | string | null }) {
  const [showSensitive, setShowSensitive] = useState(false);

  if (!payload) return null;

  let parsed: Record<string, unknown> | null = null;
  if (typeof payload === "string") {
    try {
      parsed = JSON.parse(payload);
    } catch {
      parsed = { raw: payload };
    }
  } else if (typeof payload === "object") {
    parsed = payload;
  }

  if (!parsed || Object.keys(parsed).length === 0) return null;

  if (typeof parsed.encrypted === "string") {
    return (
      <div className="rounded-2xl border border-[#E5E2DA] bg-[#F7F5F0] p-4 flex items-center gap-3 text-xs text-[#6F6D68]">
        <Lock className="w-4 h-4 text-[var(--accent)] shrink-0" />
        <div>
          <div className="font-semibold text-[#181817]">Encrypted Payload</div>
          <div>
            Elevated Viewer role and an app encryption key in <code className="font-mono">/apps</code> are required to decrypt.
          </div>
        </div>
      </div>
    );
  }

  const entries = Object.entries(parsed);

  return (
    <div className="border border-amber-600/40 bg-amber-500/5 p-3 sm:p-4 space-y-3 font-mono mt-3">
      {/* Payload Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-amber-600/20 pb-2.5">
        <div className="flex items-center gap-2 flex-wrap">
          <ShieldAlert className="w-4 h-4 text-amber-600 shrink-0" />
          <span className="text-[11px] font-bold uppercase tracking-wider text-amber-700 whitespace-nowrap">
            Sensitive Log Payload
          </span>
          <span className="text-[9px] font-bold uppercase tracking-wider px-1.5 py-0.5 border border-amber-600/40 text-amber-700 bg-amber-500/10 whitespace-nowrap">
            SENSITIVE
          </span>
        </div>

        <button
          type="button"
          onClick={() => setShowSensitive((v) => !v)}
          className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-amber-700 hover:text-amber-900 transition-colors cursor-pointer shrink-0 whitespace-nowrap"
        >
          {showSensitive ? (
            <>
              <EyeOff className="w-3.5 h-3.5" />
              <span>Hide Payload</span>
            </>
          ) : (
            <>
              <Eye className="w-3.5 h-3.5" />
              <span>Reveal Payload</span>
            </>
          )}
        </button>
      </div>

      {/* Payload Content / Summary */}
      {showSensitive ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs pt-1">
          {entries.map(([key, val]) => (
            <div key={key} className="p-2.5 border border-[var(--border-subtle)] bg-[var(--bg-primary)] space-y-1">
              <span className="block text-[10px] font-bold uppercase tracking-widest text-[var(--text-secondary)]">
                {key}
              </span>
              <span className="break-all font-semibold text-[var(--text-primary)] text-[11px]">
                {val == null ? "—" : typeof val === "object" ? JSON.stringify(val) : String(val)}
              </span>
            </div>
          ))}
        </div>
      ) : (
        <div className="text-[11px] text-[var(--text-secondary)] flex flex-wrap items-center justify-between gap-2 py-0.5">
          <span className="flex items-center gap-1.5">
            <Lock className="w-3 h-3 text-amber-600/70 shrink-0 inline" />
            <span>Contains {entries.length} sensitive key{entries.length === 1 ? "" : "s"} (hidden by default).</span>
          </span>
          <span className="text-[10px] font-bold text-amber-700 uppercase tracking-wider whitespace-nowrap">
            Click Reveal to view
          </span>
        </div>
      )}
    </div>
  );
}

function Field({ label, value }: { label: string; value: string | null }) {
  return (
    <div>
      <span className="block text-[10px] font-bold uppercase tracking-widest text-[var(--text-secondary)]">
        {label}
      </span>
      <span className="break-all">{value ?? "—"}</span>
    </div>
  );
}

function formatTs(iso: string | null): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

const CSV_COLUMNS = [
  "occurred_at",
  "received_at",
  "domain",
  "source_app",
  "event_type",
  "action",
  "user_id",
  "entity_id",
  "item_count",
  "event_id",
] as const;

function toCsv(rows: AuditLogEntry[]): string {
  const cell = (v: unknown) => {
    const s = v == null ? "" : typeof v === "object" ? JSON.stringify(v) : String(v);
    return `"${s.replace(/"/g, '""')}"`;
  };
  const header = CSV_COLUMNS.join(",");
  const lines = rows.map((r) =>
    [
      r.occurredAt,
      r.receivedAt,
      r.domain,
      r.sourceApp,
      r.eventType,
      r.action,
      r.userId,
      r.entityId,
      r.itemCount,
      r.eventId,
    ]
      .map(cell)
      .join(",")
  );
  return [header, ...lines].join("\r\n") + "\r\n";
}

function triggerDownload(filename: string, text: string, mime: string) {
  const blob = new Blob([text], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
