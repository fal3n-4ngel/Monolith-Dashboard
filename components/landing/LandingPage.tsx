"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useSession, signIn } from "next-auth/react";
import { ArrowRight, ArrowUpRight, Minus, Plus, Terminal } from "lucide-react";
import { MonolithLogo } from "@/components/MonolithLogo";

const GITHUB_ISSUE_URL = "https://github.com/fal3n-4ngel/monolith-dashboard/issues/new/choose";

const NAV_LINKS = [
  { href: "#overview", label: "Overview" },
  { href: "#dataset", label: "Dataset" },
  { href: "#apps", label: "Stack" },
  { href: "#use-cases", label: "Use Cases" },
  { href: "/docs", label: "Docs" },
];

const INTEGRATION_BADGES = [
  { name: "continuum-home", role: "Client App" },
  { name: "Chayakudikanpooyalo", role: "Client App" },
  { name: "monolith-api", role: "Ingestion Engine" },
  { name: "monolith-dashboard", role: "Docs & MCP Host" },
  { name: "BigQuery", role: "Data Warehouse" },
];

type AppStream = {
  id: string;
  name: string;
  tables: { table: string; events: string }[];
  sampleSql: string;
};

const APP_STREAMS: AppStream[] = [
  {
    id: "continuum-home",
    name: "continuum-home",
    tables: [
      { table: "events.continuum_home_expenses", events: "EXPENSE_CREATED, UPDATED, DELETED" },
      { table: "events.continuum_home_investments", events: "INVESTMENT_CREATED, UPDATED, DELETED" },
      { table: "events.continuum_home_subscriptions", events: "SUBSCRIPTION_CREATED, UPDATED, DELETED" },
      { table: "events.continuum_home_account", events: "SALARY_LOGGED, USER_CREATED" },
      { table: "events.continuum_home_watchlist", events: "WATCHLIST_ADDED, UPDATED, REMOVED" },
    ],
    sampleSql: `SELECT event_type, COUNT(*) AS total\nFROM events.all_events\nWHERE source_app = 'continuum-home'\nGROUP BY event_type;`,
  },
  {
    id: "chayakudikanpooyalo",
    name: "Chayakudikanpooyalo",
    tables: [
      { table: "events.chayakudikanpooyalo_orders", events: "ORDER_CREATED, SETTLED, CANCELLED" },
      { table: "events.chayakudikanpooyalo_sessions", events: "SESSION_STARTED, CLOSED" },
    ],
    sampleSql: `SELECT occurred_at, action, entity_id\nFROM events.all_events\nWHERE source_app = 'chayakudikanpooyalo'\nORDER BY occurred_at DESC LIMIT 25;`,
  },
  {
    id: "monolith-dashboard",
    name: "monolith-dashboard",
    tables: [
      { table: "events.monolith_dashboard_usage", events: "REPORT_RUN, MCP_QUERY, WORKSPACE_SIGNIN" },
    ],
    sampleSql: `SELECT user_id, event_type, occurred_at\nFROM events.all_events\nWHERE source_app = 'monolith-dashboard'\nORDER BY occurred_at DESC;`,
  },
];

const PROBLEM_CARDS = [
  {
    tag: "01",
    label: "Siloed",
    title: "Each app kept its own history, on its own",
    body: "continuum-home and Chayakudikanpooyalo each logged what happened inside them, but nowhere in the same place — auditing either meant digging through a different app every time.",
  },
  {
    tag: "02",
    label: "Unaudited",
    title: "No record of what changed, or when",
    body: "Without a shared event log, answering \"what happened to this record and who touched it\" meant reconstructing history from application state after the fact.",
  },
  {
    tag: "03",
    label: "Scattered",
    title: "Data lived in as many places as apps",
    body: "Every app had its own database, so there was never one place to point a query and get an answer across the whole ecosystem.",
  },
  {
    tag: "04",
    label: "Slow",
    title: "Cross-app reports meant manual joins",
    body: "Pulling one report across multiple apps meant exporting from each database separately and joining them by hand, every single time.",
  },
];

const USE_CASES = [
  {
    title: "Event audits, per app",
    body: "Every domain event from continuum-home and Chayakudikanpooyalo is recorded the moment it happens — a full, permanent audit trail per app, no reconstruction required.",
  },
  {
    title: "One data place",
    body: "Every app writes into the same permanent BigQuery warehouse instead of its own siloed database, so there's exactly one place to look, not one per app.",
  },
  {
    title: "Query for reports",
    body: "Run SQL straight against events.all_events for cross-app reports, or ask an MCP-connected AI agent the same question in plain English inside the IDE.",
  },
  {
    title: "Adding the next app",
    body: "New apps join the same pipeline through one integration ticket — a registered sourceApp, an allowlisted event type, and a provisioned BigQuery table.",
  },
];

function DashboardButton({
  variant = "dark",
  size = "md",
}: {
  variant?: "dark" | "light";
  size?: "sm" | "md";
}) {
  const { status } = useSession();
  const authed = status === "authenticated";
  const label = authed ? "Open Dashboard" : "Login";

  const sizeCls = size === "sm" ? "px-3 py-1.5 text-[10px]" : "px-4 py-2.5 text-[11px]";
  const colorCls =
    variant === "dark"
      ? "bg-[#181817] text-[#EFECE6] hover:bg-[#2B2B29]"
      : "bg-[#E3E0D8] text-[#181817] hover:bg-[#D8D4CA]";

  const cls = `inline-flex items-center gap-2 rounded-[4px] font-mono font-semibold uppercase tracking-wider transition-colors cursor-pointer ${sizeCls} ${colorCls}`;
  const dot = <span className="w-1.5 h-1.5 rounded-full bg-[#F26522] shrink-0" aria-hidden="true" />;

  return authed ? (
    <Link href="/audit" className={cls}>
      <span>{label}</span>
      {dot}
    </Link>
  ) : (
    <button
      type="button"
      onClick={() => signIn("google", { callbackUrl: "/audit" }, { prompt: "select_account" })}
      className={cls}
    >
      <span>{label}</span>
      {dot}
    </button>
  );
}

function SmoothSpiralCanvas({ className = "" }: { className?: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const boostedRef = useRef(false);
  const [boosted, setBoosted] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let rafId = 0;
    let angle = 0;
    let speed = 0.0022;

    const rings = [
      { r: 85, text: "MONOLITH  ·  AUDIT  ·  STREAM  ·  ", speed: 1.5, alpha: 0.55 },
      { r: 135, text: "CONTINUUM-HOME  ·  CHAYAKUDIKANPOOYALO  ·  ", speed: -1.1, alpha: 0.68 },
      { r: 185, text: "EVENTS.ALL_EVENTS  ·  BIGQUERY  ·  MCP SERVER  ·  ", speed: 0.85, alpha: 0.78 },
      { r: 238, text: "FAIL-CLOSED INGEST  ·  PER-APP SCOPING  ·  POSTBACK  ·  ", speed: -0.65, alpha: 0.62 },
      { r: 292, text: "EVERY APP'S DATA  ·  ONE PLACE TO ASK  ·  MONOLITH  ·  ", speed: 0.5, alpha: 0.75 },
      { r: 348, text: "OIDC AUTH  ·  CSV REPORTS  ·  AUDIT ARCHITECTURE  ·  ", speed: -0.4, alpha: 0.5 },
    ];

    const resize = () => {
      const parent = canvas.parentElement;
      if (!parent) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = parent.clientWidth;
      const h = parent.clientHeight;
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    window.addEventListener("resize", resize);

    const draw = () => {
      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      const cx = w / 2;
      const cy = h / 2;

      const targetSpeed = boostedRef.current ? 0.011 : 0.0022;
      speed += (targetSpeed - speed) * 0.08;
      angle += speed;

      ctx.clearRect(0, 0, w, h);

      // Subtle dot grid
      ctx.fillStyle = "rgba(130, 127, 118, 0.22)";
      const step = 20;
      for (let x = step / 2; x < w; x += step) {
        for (let y = step / 2; y < h; y += step) {
          ctx.fillRect(x, y, 1, 1);
        }
      }

      // Scale rings proportionally to container
      const scale = Math.min(w, h) / 620;

      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.font = `600 ${Math.max(9, Math.round(10.5 * Math.max(scale, 0.85)))}px "Geist Mono", ui-monospace, monospace`;

      for (const ring of rings) {
        const radius = ring.r * Math.max(scale, 0.72);
        const chars = ring.text.repeat(3);
        const charStep = (Math.PI * 2) / chars.length;
        const ringOffset = angle * ring.speed;

        ctx.fillStyle = `rgba(239, 236, 230, ${ring.alpha})`;
        for (let i = 0; i < chars.length; i++) {
          const ch = chars[i];
          if (ch === " ") continue;
          const a = ringOffset + i * charStep;
          const x = cx + Math.cos(a) * radius;
          const y = cy + Math.sin(a) * radius;
          ctx.save();
          ctx.translate(x, y);
          ctx.rotate(a + Math.PI / 2);
          ctx.fillText(ch, 0, 0);
          ctx.restore();
        }
      }

      // Center core
      ctx.beginPath();
      ctx.arc(cx, cy, 4.5, 0, Math.PI * 2);
      ctx.fillStyle = "#F26522";
      ctx.fill();

      ctx.beginPath();
      ctx.arc(cx, cy, 20, 0, Math.PI * 2);
      ctx.strokeStyle = "rgba(239, 236, 230, 0.25)";
      ctx.setLineDash([2, 3]);
      ctx.stroke();
      ctx.setLineDash([]);

      rafId = window.requestAnimationFrame(draw);
    };

    rafId = window.requestAnimationFrame(draw);

    return () => {
      window.removeEventListener("resize", resize);
      window.cancelAnimationFrame(rafId);
    };
  }, []);

  const setHold = (val: boolean) => {
    boostedRef.current = val;
    setBoosted(val);
  };

  return (
    <div
      onMouseDown={() => setHold(true)}
      onMouseUp={() => setHold(false)}
      onMouseLeave={() => setHold(false)}
      onTouchStart={() => setHold(true)}
      onTouchEnd={() => setHold(false)}
      className={`relative w-full h-full min-h-[420px] lg:min-h-[580px] bg-[#141413] overflow-hidden select-none cursor-pointer ${className}`}
    >
      <canvas ref={canvasRef} className="block w-full h-full" />

      <div className="absolute top-5 right-5 px-2.5 py-1 rounded-[4px] bg-[#1F1F1D]/90 border border-[#333330] font-mono text-[9px] uppercase tracking-[0.16em] text-[#A8A59E] flex items-center gap-2 pointer-events-none">
        <span className="w-1.5 h-1.5 rounded-full bg-[#F26522] animate-pulse" />
        <span>EVENTS.ALL_EVENTS</span>
      </div>

      <div className="absolute bottom-5 right-5 flex items-center gap-2">
        <span className="px-2 py-1 rounded-[3px] bg-[#EFECE6] text-[#181817] font-mono text-[9px] font-semibold uppercase tracking-widest shadow-sm pointer-events-none">
          {boosted ? "STREAMING" : "CLICK & HOLD"}
        </span>
        <Link
          href="/docs"
          onClick={(e) => e.stopPropagation()}
          className="px-2.5 py-1 rounded-[3px] bg-[#242422] hover:bg-[#2F2F2C] text-[#EFECE6] border border-[#383834] font-mono text-[9px] font-semibold uppercase tracking-widest transition-colors"
        >
          LEARN MORE
        </Link>
      </div>
    </div>
  );
}

function SpiralFooterCta() {
  const skylineHeights = [
    22, 34, 18, 42, 28, 16, 48, 30, 24, 38, 20, 44, 26, 18, 36, 52, 28, 22, 40, 26, 18, 34, 24, 46,
    20, 32, 16, 38, 26, 22, 44, 28,
  ];

  return (
    <section className="relative bg-[#141413] overflow-hidden">
      <div className="relative h-[360px] sm:h-[400px] flex items-center justify-center">
        <SmoothSpiralCanvas className="!min-h-0" />

        {/* Centered Alabaster Circle */}
        <div className="absolute z-10 w-[230px] h-[230px] sm:w-[270px] sm:h-[270px] rounded-full bg-[#EFECE6] text-[#181817] flex flex-col items-center justify-center text-center p-6 shadow-[0_20px_60px_rgba(0,0,0,0.45)]">
          <h2 className="text-2xl sm:text-[26px] font-medium tracking-[-0.025em] leading-[1.15] mb-4">
            Every app.
            <br />
            One dataset.
          </h2>
          <div className="flex items-center gap-2">
            <Link
              href="/docs"
              className="px-3 py-1.5 rounded-[4px] bg-[#E3E0D8] hover:bg-[#D5D1C7] text-[#181817] font-mono text-[10px] font-semibold uppercase tracking-wider transition-colors"
            >
              Docs
            </Link>
            <DashboardButton size="sm" />
          </div>
        </div>
      </div>

      {/* Jagged pixel skyline transition into #EFECE6 footer */}
      <div className="relative w-full h-12 flex items-end overflow-hidden bg-[#141413]">
        <div className="w-full grid grid-cols-16 sm:grid-cols-32 items-end">
          {skylineHeights.map((h, i) => (
            <div key={i} className="relative flex flex-col items-center justify-end">
              <div className="w-full bg-[#EFECE6]" style={{ height: `${h}px` }} />
              {i % 4 === 1 && <div className="absolute -top-2 w-1.5 h-1.5 bg-[#EFECE6] opacity-70" />}
              {i % 9 === 2 && <div className="absolute top-2 w-1.5 h-1.5 bg-[#141413]" />}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

export function LandingPage() {
  const [openCase, setOpenCase] = useState(0);
  const [activeAppId, setActiveAppId] = useState(APP_STREAMS[0].id);
  const activeStream = APP_STREAMS.find((a) => a.id === activeAppId) ?? APP_STREAMS[0];

  return (
    <div className="min-h-screen bg-[#EFECE6] font-sans text-[#181817] selection:bg-[#181817] selection:text-[#EFECE6] antialiased">
      {/* ─── TOP NAVBAR ─── */}
      <header className="sticky top-0 z-50 bg-[#EFECE6]/92 backdrop-blur-md border-b border-[#DCD8CE]">
        <div className="max-w-[1440px] mx-auto px-6 sm:px-10 h-14 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Link href="/" className="flex items-center gap-2.5">
              <div className="w-7 h-7 rounded-[4px] bg-[#181817] flex items-center justify-center">
                <MonolithLogo size={16} />
              </div>
              <span className="font-semibold text-sm tracking-tight text-[#181817]">Monolith</span>
            </Link>
            <span className="hidden md:inline-flex items-center gap-1.5 px-2 py-0.5 rounded-[3px] bg-[#E3E0D8] font-mono text-[9px] font-semibold uppercase tracking-[0.14em] text-[#6F6D68]">
              <span className="w-1.5 h-1.5 rounded-full bg-[#F26522]" />
              Audit Telemetry
            </span>
          </div>

          <nav className="hidden md:flex items-center gap-7">
            {NAV_LINKS.map((link) => (
              <a
                key={link.href}
                href={link.href}
                className="font-mono text-[11px] font-medium uppercase tracking-[0.12em] text-[#6F6D68] hover:text-[#181817] transition-colors"
              >
                {link.label}
              </a>
            ))}
          </nav>

          <div className="flex items-center gap-3">
            <a
              href={GITHUB_ISSUE_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="hidden sm:inline-flex items-center gap-1 font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-[#6F6D68] hover:text-[#181817] transition-colors"
            >
              <span>Integration Ticket</span>
              <ArrowUpRight className="w-3 h-3" />
            </a>
            <DashboardButton size="sm" />
          </div>
        </div>
      </header>

      {/* ─── SPLIT-SCREEN HERO ─── */}
      <section
        id="overview"
        className="grid grid-cols-1 lg:grid-cols-2 border-b border-[#DCD8CE]"
      >
        {/* Left Alabaster Editorial Column */}
        <div className="flex flex-col justify-between gap-8 px-6 sm:px-12 lg:px-14 py-10 lg:py-12">
          <div className="space-y-5 max-w-[520px]">
            <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-[3px] bg-[#E3E0D8] font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-[#181817]">
              <span className="w-1.5 h-1.5 rounded-full bg-[#F26522]" />
              <span>Monolith · Audit Telemetry</span>
            </div>

            <h1 className="text-4xl sm:text-5xl lg:text-[52px] font-semibold tracking-[-0.03em] leading-[1.04] text-[#181817]">
              One audit trail for every app you ship.
            </h1>

            <p className="text-[13.5px] sm:text-sm text-[#6F6D68] leading-relaxed">
              Monolith collects every domain event from{" "}
              <code className="font-mono text-xs text-[#181817]">continuum-home</code>,{" "}
              <code className="font-mono text-xs text-[#181817]">Chayakudikanpooyalo</code>, and your next
              app into a single BigQuery warehouse — so you have one place to inspect history and run
              reports.
            </p>

            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              <DashboardButton />
              <Link
                href="/docs"
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-[4px] bg-[#E3E0D8] hover:bg-[#D8D4CA] text-[#181817] font-mono text-[11px] font-semibold uppercase tracking-wider transition-colors"
              >
                Read Docs
              </Link>
            </div>
          </div>

          {/* Pipeline Diagram Card */}
          <div className="rounded-[6px] border border-dashed border-[#CFCBC0] bg-[#F7F5F0] p-4 sm:p-5 font-mono space-y-3 max-w-[520px]">
            <div className="flex items-center justify-between text-[10px] uppercase tracking-[0.14em] text-[#6F6D68]">
              <span>Pipeline Topology</span>
              <span className="inline-flex items-center gap-1.5 text-[#181817] font-semibold">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-600 animate-pulse" />
                Live
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-[1fr_auto_1fr] items-center gap-2 text-[11px]">
              <div className="rounded-[4px] border border-[#DCD8CE] bg-[#EFECE6] p-2.5 space-y-1">
                <div className="text-[9px] uppercase tracking-wider text-[#6F6D68]">Source Apps</div>
                <div className="font-semibold text-[#181817]">continuum-home</div>
                <div className="text-[#6F6D68]">Chayakudikanpooyalo</div>
              </div>

              <div className="flex sm:flex-col items-center justify-center gap-1 px-1 text-[#6F6D68]">
                <ArrowRight className="w-3.5 h-3.5 rotate-90 sm:rotate-0 text-[#F26522]" />
                <span className="text-[9px] uppercase tracking-widest">Postback</span>
              </div>

              <div className="rounded-[4px] border border-[#181817] bg-[#181817] text-[#EFECE6] p-2.5 space-y-1">
                <div className="text-[9px] uppercase tracking-wider text-[#A8A59E]">Unified Dataset</div>
                <div className="font-semibold">events.all_events</div>
                <div className="text-[#A8A59E]">BigQuery · /api/mcp</div>
              </div>
            </div>
          </div>
        </div>

        {/* Right 60fps Canvas Spiral Column */}
        <SmoothSpiralCanvas />
      </section>

      {/* ─── UNIFIED DATASET EXPLORER (COMPACT, NO EMPTY VOID) ─── */}
      <section id="dataset" className="max-w-[1320px] mx-auto px-6 sm:px-10 py-14 sm:py-16 border-b border-[#DCD8CE]">
        <div className="grid grid-cols-1 lg:grid-cols-[0.9fr_1.1fr] gap-10 lg:gap-14 items-start">
          {/* Left Summary */}
          <div className="space-y-6">
            <div className="space-y-2.5">
              <div className="text-[10px] font-mono font-semibold uppercase tracking-[0.16em] text-[#6F6D68]">
                Unified Dataset
              </div>
              <h2 className="text-2xl sm:text-4xl font-semibold tracking-[-0.025em] leading-[1.1] text-[#181817]">
                Every app&apos;s data, one place to ask.
              </h2>
              <p className="text-xs sm:text-sm text-[#6F6D68] leading-relaxed">
                Each app writes to its own per-domain BigQuery tables, and Monolith unions every stream
                automatically into <code className="font-mono text-xs text-[#181817]">events.all_events</code>.
              </p>
            </div>

            <div className="flex items-baseline gap-4 pt-2 border-t border-dashed border-[#CFCBC0]">
              <span className="text-5xl sm:text-6xl font-medium tracking-[-0.04em] tabular-nums text-[#181817]">
                08
              </span>
              <div className="space-y-0.5">
                <div className="text-xs font-semibold text-[#181817]">Domain tables unioned</div>
                <div className="text-[10px] font-mono uppercase tracking-[0.12em] text-[#6F6D68]">
                  3 Apps · 1 BigQuery View
                </div>
              </div>
            </div>

            {/* Interactive App Switcher */}
            <div className="space-y-2">
              <div className="text-[10px] font-mono uppercase tracking-[0.14em] text-[#6F6D68]">
                Inspect App Streams
              </div>
              <div className="flex flex-wrap gap-1.5">
                {APP_STREAMS.map((app) => {
                  const active = app.id === activeAppId;
                  return (
                    <button
                      key={app.id}
                      type="button"
                      onClick={() => setActiveAppId(app.id)}
                      className={`px-3 py-1.5 rounded-[4px] font-mono text-[11px] font-semibold transition-colors cursor-pointer ${
                        active
                          ? "bg-[#181817] text-[#EFECE6]"
                          : "bg-[#E3E0D8] text-[#181817] hover:bg-[#D8D4CA]"
                      }`}
                    >
                      {app.name}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Right Dashed Ledger + SQL Preview Card */}
          <div className="rounded-[6px] border border-dashed border-[#CFCBC0] bg-[#F7F5F0] p-5 sm:p-6 font-mono space-y-5">
            <div className="flex items-center justify-between text-[10px] font-semibold uppercase tracking-[0.16em] text-[#6F6D68] pb-3 border-b border-dashed border-[#CFCBC0]">
              <span>{activeStream.name}</span>
              <span>→ EVENTS.ALL_EVENTS</span>
            </div>

            <div className="space-y-2">
              {activeStream.tables.map((t) => (
                <div
                  key={t.table}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 px-3 py-2 rounded-[4px] bg-[#EFECE6] border border-[#DCD8CE] text-[11px]"
                >
                  <span className="font-semibold text-[#181817]">{t.table}</span>
                  <span className="text-[10px] text-[#6F6D68] truncate">{t.events}</span>
                </div>
              ))}
            </div>

            <div className="rounded-[4px] bg-[#181817] text-[#EFECE6] p-4 space-y-2">
              <div className="flex items-center gap-1.5 text-[9px] uppercase tracking-[0.16em] text-[#A8A59E]">
                <Terminal className="w-3 h-3 text-[#F26522]" />
                <span>Sample BigQuery / MCP Query</span>
              </div>
              <pre className="text-[11px] leading-relaxed overflow-x-auto text-[#EFECE6]">
                <code>{activeStream.sampleSql}</code>
              </pre>
            </div>
          </div>
        </div>
      </section>

      {/* ─── INTEGRATION STRIP ─── */}
      <section id="apps" className="max-w-[1320px] mx-auto px-6 sm:px-10 py-14 border-b border-[#DCD8CE]">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6">
          <div>
            <div className="text-[10px] font-mono font-semibold uppercase tracking-[0.16em] text-[#6F6D68] mb-2">
              Connected Stack
            </div>
            <h2 className="text-2xl sm:text-3xl font-semibold tracking-[-0.025em] text-[#181817]">
              Works natively across Next.js, Spring Boot, BigQuery, and MCP.
            </h2>
          </div>
          <a
            href={GITHUB_ISSUE_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 text-[11px] font-mono font-semibold uppercase tracking-wider text-[#181817] hover:text-[#F26522] transition-colors shrink-0"
          >
            <span>Open Integration Ticket</span>
            <ArrowUpRight className="w-3.5 h-3.5" />
          </a>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-5 border border-[#DCD8CE] rounded-[6px] overflow-hidden bg-[#F7F5F0] divide-y sm:divide-y-0 sm:divide-x divide-[#DCD8CE]">
          {INTEGRATION_BADGES.map((badge) => (
            <div key={badge.name} className="p-4 sm:p-5 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-[10px] uppercase tracking-wider text-[#6F6D68]">
                  {badge.role}
                </span>
                <span className="w-1.5 h-1.5 rounded-full bg-[#F26522]/80" />
              </div>
              <div className="font-mono text-xs sm:text-sm font-semibold text-[#181817] truncate">
                {badge.name}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* ─── WHY MONOLITH (4-CARD GRID) ─── */}
      <section className="max-w-[1320px] mx-auto px-6 sm:px-10 py-14 border-b border-[#DCD8CE]">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 lg:gap-16 mb-8">
          <div className="space-y-2">
            <span className="text-[10px] font-mono font-semibold uppercase tracking-[0.16em] text-[#6F6D68]">
              Before Monolith
            </span>
            <h2 className="text-2xl sm:text-4xl font-semibold tracking-[-0.025em] leading-[1.1] text-[#181817]">
              Every app was its own island.
            </h2>
          </div>
          <p className="text-xs sm:text-sm text-[#6F6D68] leading-relaxed lg:pt-6">
            continuum-home and Chayakudikanpooyalo each ran fine on their own, but nothing tied them together —
            no shared audit trail, no shared storage, no way to ask one question across both.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 border border-dashed border-[#CFCBC0] rounded-[6px] bg-[#F7F5F0] divide-y sm:divide-y-0 sm:divide-x divide-dashed divide-[#CFCBC0]">
          {PROBLEM_CARDS.map((card) => (
            <div key={card.tag} className="p-5 flex flex-col justify-between gap-5">
              <div className="flex items-center justify-between text-[10px] font-mono font-semibold uppercase tracking-[0.14em] text-[#6F6D68]">
                <span>{card.label}</span>
                <span>[{card.tag}]</span>
              </div>
              <div className="space-y-2">
                <h3 className="text-base font-semibold tracking-[-0.015em] leading-snug text-[#181817]">
                  {card.title}
                </h3>
                <p className="text-xs text-[#6F6D68] leading-relaxed">{card.body}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* ─── USE CASES ACCORDION ─── */}
      <section id="use-cases" className="max-w-[1320px] mx-auto px-6 sm:px-10 py-14 sm:py-16">
        <div className="grid grid-cols-1 lg:grid-cols-[0.9fr_1.1fr] gap-10 items-start">
          <div className="space-y-4">
            <span className="text-[10px] font-mono font-semibold uppercase tracking-[0.16em] text-[#6F6D68]">
              Use Cases
            </span>
            <h2 className="text-3xl sm:text-4xl font-semibold tracking-[-0.025em] leading-[1.1] text-[#181817]">
              What Monolith is actually for.
            </h2>
            <p className="text-xs sm:text-sm text-[#6F6D68] leading-relaxed max-w-[380px]">
              One audit trail per app, one warehouse for all of them, one place to run the query.
            </p>
            <div className="pt-2">
              <Link
                href="/docs"
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-[4px] bg-[#181817] text-[#EFECE6] hover:bg-[#2B2B29] font-mono text-[11px] font-semibold uppercase tracking-wider transition-colors"
              >
                <span>Explore Full Specs</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>

          <div className="border-t border-dashed border-[#CFCBC0]">
            {USE_CASES.map((useCase, i) => {
              const isOpen = openCase === i;
              return (
                <div key={useCase.title} className="border-b border-dashed border-[#CFCBC0]">
                  <button
                    onClick={() => setOpenCase(isOpen ? -1 : i)}
                    className="w-full flex items-center justify-between py-4 text-left cursor-pointer group"
                  >
                    <span className="text-lg sm:text-xl font-medium tracking-[-0.02em] text-[#181817] group-hover:text-[#6F6D68] transition-colors">
                      {useCase.title}
                    </span>
                    {isOpen ? (
                      <Minus className="w-4 h-4 text-[#F26522] shrink-0" />
                    ) : (
                      <Plus className="w-4 h-4 text-[#6F6D68] shrink-0" />
                    )}
                  </button>
                  {isOpen && (
                    <p className="pb-4 text-xs sm:text-[13px] text-[#6F6D68] leading-relaxed max-w-[520px]">
                      {useCase.body}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* ─── DARK SPIRAL CTA + SKYLINE DISSOLVE ─── */}
      <SpiralFooterCta />

      {/* ─── ALABASTER MULTI-COLUMN FOOTER ─── */}
      <footer className="bg-[#EFECE6] text-[#181817] py-12 px-6 sm:px-10">
        <div className="max-w-[1320px] mx-auto grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-[1.5fr_1fr_1fr] gap-10 items-start">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-[4px] bg-[#181817] flex items-center justify-center">
              <MonolithLogo size={18} />
            </div>
            <div className="font-mono text-xs font-bold uppercase tracking-[0.14em] leading-tight">
              Monolith
              <div className="text-[10px] font-medium text-[#6F6D68] tracking-[0.12em]">
                Audit Architecture
              </div>
            </div>
          </div>

          <div className="space-y-3 font-mono text-[11px]">
            <div className="text-[#6F6D68] font-sans text-xs font-medium">Resources</div>
            <div className="flex flex-col gap-2 uppercase tracking-[0.12em]">
              <Link href="/docs" className="hover:text-[#F26522] transition-colors w-fit">Docs</Link>
              <Link href="/audit" className="hover:text-[#F26522] transition-colors w-fit">Audit Log</Link>
              <Link href="/reports" className="hover:text-[#F26522] transition-colors w-fit">Reports</Link>
              <a
                href={GITHUB_ISSUE_URL}
                target="_blank"
                rel="noreferrer"
                className="hover:text-[#F26522] transition-colors w-fit"
              >
                Integration Ticket
              </a>
            </div>
          </div>

          <div className="space-y-3 font-mono text-[11px]">
            <div className="text-[#6F6D68] font-sans text-xs font-medium">Legal</div>
            <div className="flex flex-col gap-2 uppercase tracking-[0.12em]">
              <Link href="/privacy" className="hover:text-[#F26522] transition-colors w-fit">Privacy Policy</Link>
              <Link href="/terms" className="hover:text-[#F26522] transition-colors w-fit">Terms of Service</Link>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
