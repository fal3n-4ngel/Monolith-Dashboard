"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useSession, signIn } from "next-auth/react";
import { ArrowDown, ArrowRight, ArrowUpRight, Minus, Plus } from "lucide-react";
import { MonolithLogo } from "@/components/MonolithLogo";

const GITHUB_ISSUE_URL = "https://github.com/fal3n-4ngel/monolith-dashboard/issues/new/choose";

const NAV_LINKS = [
  { href: "#overview", label: "Overview" },
  { href: "#ledger", label: "Dataset" },
  { href: "#apps", label: "Integrations" },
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

type LedgerRow = {
  id: string;
  group: string;
  groupMeta: string;
  label: string;
  target: string;
  count: number;
};

const LEDGER_ROWS: LedgerRow[] = [
  { id: "exp", group: "CONTINUUM-HOME", groupMeta: "5 TABLES", label: "EXPENSES · CREATE / UPDATE / DELETE", target: "BQ", count: 1 },
  { id: "inv", group: "CONTINUUM-HOME", groupMeta: "5 TABLES", label: "INVESTMENTS · PORTFOLIO EVENTS", target: "BQ", count: 2 },
  { id: "sub", group: "CONTINUUM-HOME", groupMeta: "5 TABLES", label: "SUBSCRIPTIONS · BILLING CHANGES", target: "BQ", count: 3 },
  { id: "sal", group: "CONTINUUM-HOME", groupMeta: "5 TABLES", label: "SALARY + ACCOUNT · PROFILE LOGS", target: "BQ", count: 4 },
  { id: "wat", group: "CONTINUUM-HOME", groupMeta: "5 TABLES", label: "WATCHLIST · MEDIA ACTIVITY", target: "BQ", count: 5 },
  { id: "chaya", group: "CHAYAKUDIKANPOOYALO", groupMeta: "1 TABLE", label: "APP EVENTS · DOMAIN TELEMETRY", target: "BQ", count: 6 },
  { id: "rep", group: "MONOLITH-DASHBOARD", groupMeta: "2 TABLES", label: "REPORT_RUN · CSV EXPORTS", target: "BQ", count: 7 },
  { id: "mcp", group: "MONOLITH-DASHBOARD", groupMeta: "2 TABLES", label: "MCP_QUERY · AI AGENT CALLS", target: "BQ", count: 8 },
  { id: "next", group: "FUTURE APPS", groupMeta: "1 CONFIG", label: "APPS.JSON → AUTO-PROVISIONED", target: "ALL", count: 9 },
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

const SPIRAL_RINGS = [
  { r: 300, text: "THE AUDIT ARCHITECTURE  ·  EVENT STREAM  ·  BIGQUERY  ·  THE AUDIT ARCHITECTURE  ·  ", size: 11, speed: "72s", reverse: false, opacity: 0.72 },
  { r: 252, text: "FAIL-CLOSED VALIDATION  ·  ZERO-SECRET OIDC  ·  MONOLITH API  ·  ", size: 10.5, speed: "58s", reverse: true, opacity: 0.58 },
  { r: 206, text: "THE AUDIT ARCHITECTURE  ·  MCP TOOLS  ·  PERMANENT RETENTION  ·  ", size: 10, speed: "46s", reverse: false, opacity: 0.68 },
  { r: 164, text: "CONTINUUM-HOME  ·  CHAYAKUDIKANPOOYALO  ·  EVENTS.ALL_EVENTS  ·  ", size: 9.5, speed: "38s", reverse: true, opacity: 0.5 },
  { r: 124, text: "THE AUDIT ARCHITECTURE  ·  POSTBACK  ·  TELEMETRY  ·  ", size: 9, speed: "30s", reverse: false, opacity: 0.62 },
  { r: 86, text: "MONOLITH  ·  AUDIT  ·  STREAM  ·  ", size: 8.5, speed: "22s", reverse: true, opacity: 0.45 },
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

function ConcentricSpiralCanvas() {
  const [boosted, setBoosted] = useState(false);

  return (
    <div
      onMouseDown={() => setBoosted(true)}
      onMouseUp={() => setBoosted(false)}
      onMouseLeave={() => setBoosted(false)}
      onTouchStart={() => setBoosted(true)}
      onTouchEnd={() => setBoosted(false)}
      className="relative w-full h-full min-h-[460px] lg:min-h-[680px] bg-[#141413] overflow-hidden select-none flex items-center justify-center cursor-pointer group"
    >
      <div
        className="absolute inset-0 opacity-25 pointer-events-none"
        style={{
          backgroundImage: "radial-gradient(#5A5852 1px, transparent 1px)",
          backgroundSize: "16px 16px",
        }}
      />

      <svg
        viewBox="-340 -340 680 680"
        shapeRendering="optimizeSpeed"
        className={`w-[124%] max-w-[680px] h-auto will-change-transform transition-transform duration-500 ${
          boosted ? "scale-[1.05]" : "group-hover:scale-[1.02]"
        }`}
      >
        <defs>
          {SPIRAL_RINGS.map((ring, idx) => (
            <path
              key={idx}
              id={`hero-ring-${idx}`}
              d={`M 0, -${ring.r} A ${ring.r},${ring.r} 0 1,1 -0.01,-${ring.r} Z`}
            />
          ))}
        </defs>

        {SPIRAL_RINGS.map((ring, idx) => (
          <g
            key={idx}
            className="will-change-transform"
            style={{
              animation: `spin ${boosted ? "10s" : ring.speed} linear infinite ${ring.reverse ? "reverse" : "normal"}`,
              transformOrigin: "0px 0px",
            }}
          >
            <text
              fill="#EFECE6"
              fillOpacity={ring.opacity}
              fontSize={ring.size}
              fontFamily="var(--font-mono)"
              letterSpacing="0.22em"
            >
              <textPath href={`#hero-ring-${idx}`} startOffset="0%">
                {ring.text}
              </textPath>
            </text>
          </g>
        ))}

        <circle cx="0" cy="0" r="4.5" fill="#F26522" />
        <circle cx="0" cy="0" r="16" fill="none" stroke="#EFECE6" strokeOpacity="0.28" strokeDasharray="2 3" />
        <circle cx="0" cy="0" r="46" fill="none" stroke="#EFECE6" strokeOpacity="0.14" />
      </svg>

      {/* Corner telemetry badge */}
      <div className="absolute top-5 right-5 px-2.5 py-1 rounded-[4px] bg-[#1F1F1D]/90 border border-[#333330] font-mono text-[9px] uppercase tracking-[0.16em] text-[#A8A59E] flex items-center gap-2">
        <span className="w-1.5 h-1.5 rounded-full bg-[#F26522] animate-pulse" />
        <span>EVENTS.ALL_EVENTS</span>
      </div>

      {/* Interactive hint pill */}
      <div className="absolute bottom-6 right-6 flex items-center gap-2">
        <span className="px-2 py-1 rounded-[3px] bg-[#EFECE6] text-[#181817] font-mono text-[9px] font-semibold uppercase tracking-widest shadow-sm">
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

function ReceiptScrollSection() {
  const containerRef = useRef<HTMLDivElement>(null);
  const [visibleCount, setVisibleCount] = useState(2);

  useEffect(() => {
    let rafId = 0;

    const update = () => {
      rafId = 0;
      const el = containerRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const totalScrollable = el.offsetHeight - window.innerHeight;
      if (totalScrollable <= 0) {
        setVisibleCount((prev) => (prev === LEDGER_ROWS.length ? prev : LEDGER_ROWS.length));
        return;
      }
      const scrolled = Math.min(Math.max(-rect.top, 0), totalScrollable);
      const progress = scrolled / totalScrollable;
      const nextCount = Math.min(
        LEDGER_ROWS.length,
        Math.max(2, Math.round(2 + progress * (LEDGER_ROWS.length - 2)))
      );
      setVisibleCount((prev) => (prev === nextCount ? prev : nextCount));
    };

    const onScroll = () => {
      if (!rafId) {
        rafId = window.requestAnimationFrame(update);
      }
    };

    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, []);

  const printedRows = LEDGER_ROWS.slice(0, visibleCount);
  const currentCount = printedRows[printedRows.length - 1]?.count ?? 2;
  const isComplete = visibleCount >= LEDGER_ROWS.length;

  const grouped: { group: string; groupMeta: string; rows: LedgerRow[] }[] = [];
  for (const row of printedRows) {
    const last = grouped[grouped.length - 1];
    if (last && last.group === row.group) {
      last.rows.push(row);
    } else {
      grouped.push({ group: row.group, groupMeta: row.groupMeta, rows: [row] });
    }
  }

  return (
    <section
      id="ledger"
      ref={containerRef}
      className="relative h-[175vh] border-b border-[#DCD8CE] bg-[#EFECE6]"
    >
      <div className="sticky top-0 min-h-screen flex items-center">
        <div className="max-w-[1320px] w-full mx-auto px-6 sm:px-10 py-16 grid grid-cols-1 lg:grid-cols-[1fr_1.1fr] gap-12 lg:gap-16 items-center">
          {/* Left Animated Counter */}
          <div className="space-y-8">
            <div className="space-y-3 max-w-[420px]">
              <h2 className="text-2xl sm:text-3xl font-medium tracking-[-0.025em] leading-[1.15] text-[#181817]">
                Every app&apos;s data, one place to ask.
              </h2>
              <p className="text-xs sm:text-[13px] text-[#6F6D68] leading-relaxed">
                Each app used to keep its own history in its own database. Monolith unions every app and
                domain table into one BigQuery dataset — so cross-app reports and AI queries hit a single
                source of truth.
              </p>
            </div>

            <div className="space-y-3 pt-2">
              <div className="text-7xl sm:text-[104px] font-medium tracking-[-0.045em] leading-none text-[#181817] tabular-nums">
                {String(currentCount).padStart(2, "0")}
              </div>
              <div className="flex items-center gap-2 text-[10px] font-mono uppercase tracking-[0.14em] text-[#6F6D68]">
                <span>Streams unioned into</span>
                <span className="px-1.5 py-0.5 rounded-[3px] bg-[#E3E0D8] text-[#181817] font-semibold">
                  1 DATASET · EVENTS.ALL_EVENTS
                </span>
              </div>
            </div>
          </div>

          {/* Right Printing Receipt */}
          <div className="flex flex-col items-stretch">
            <div className="relative border border-dashed border-[#CFCBC0] bg-[#F7F5F0]/85 p-5 sm:p-7 font-mono">
              <span className="absolute -top-[9px] -left-[5px] text-xs text-[#9C9990] select-none">+</span>
              <span className="absolute -top-[9px] -right-[5px] text-xs text-[#9C9990] select-none">+</span>
              <span className="absolute -bottom-[9px] -left-[5px] text-xs text-[#9C9990] select-none">+</span>
              <span className="absolute -bottom-[9px] -right-[5px] text-xs text-[#9C9990] select-none">+</span>

              <div className="flex items-center justify-between text-[10px] font-semibold uppercase tracking-[0.16em] text-[#6F6D68] pb-4 border-b border-dashed border-[#CFCBC0]">
                <span>SOURCE TABLES</span>
                <span>→ EVENTS.ALL_EVENTS</span>
              </div>

              <div className="divide-y divide-dashed divide-[#DCD8CE]">
                {grouped.map((g) => (
                  <div key={g.group} className="py-3.5 space-y-1.5">
                    <div className="flex items-center justify-between text-[10px] uppercase tracking-[0.14em] text-[#6F6D68]">
                      <span>{g.group}</span>
                      <span>{g.groupMeta}</span>
                    </div>
                    <div className="space-y-1">
                      {g.rows.map((row) => {
                        const isLatest = row.id === printedRows[printedRows.length - 1]?.id && !isComplete;
                        return (
                          <div
                            key={row.id}
                            className={`flex items-center gap-2 px-2 py-1 rounded-[2px] text-[11px] uppercase tracking-wider transition-colors ${
                              isLatest ? "bg-[#181817] text-[#EFECE6]" : "text-[#181817]"
                            }`}
                          >
                            <span className="shrink-0">{row.label}</span>
                            <span
                              className={`flex-1 border-b border-dotted ${
                                isLatest ? "border-[#6F6D68]" : "border-[#CFCBC0]"
                              }`}
                            />
                            <span className="shrink-0 tabular-nums">{row.target}</span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Receipt printer slot line while printing */}
            {!isComplete && (
              <div className="relative h-[2px] bg-[#181817] mx-[-10px]">
                <span className="absolute right-8 -top-[3px] w-4 h-[5px] bg-[#181817]" />
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}

function SpiralFooterCta() {
  const footerRings = [
    { r: 340, text: "THE AUDIT ARCHITECTURE  ·  EVENT STREAM  ·  BIGQUERY  ·  THE AUDIT ARCHITECTURE  ·  ", size: 12, opacity: 0.7 },
    { r: 290, text: "FAIL-CLOSED VALIDATION  ·  ZERO-SECRET OIDC  ·  THE AUDIT ARCHITECTURE  ·  ", size: 11.5, opacity: 0.58 },
    { r: 242, text: "THE AUDIT ARCHITECTURE  ·  MCP SERVER  ·  PERMANENT RETENTION  ·  ", size: 11, opacity: 0.65 },
    { r: 196, text: "CONTINUUM-HOME  ·  CHAYAKUDIKANPOOYALO  ·  EVENTS.ALL_EVENTS  ·  ", size: 10, opacity: 0.5 },
    { r: 152, text: "THE AUDIT ARCHITECTURE  ·  POSTBACK  ·  TELEMETRY  ·  ", size: 9.5, opacity: 0.6 },
  ];

  // Jagged skyline blocks transitioning from #141413 into #EFECE6
  const skylineHeights = [
    22, 34, 18, 42, 28, 16, 48, 30, 24, 38, 20, 44, 26, 18, 36, 52, 28, 22, 40, 26, 18, 34, 24, 46,
    20, 32, 16, 38, 26, 22, 44, 28,
  ];

  return (
    <section className="relative bg-[#141413] overflow-hidden">
      {/* Subtle dot matrix */}
      <div
        className="absolute inset-0 opacity-20 pointer-events-none"
        style={{
          backgroundImage: "radial-gradient(#5A5852 1px, transparent 1px)",
          backgroundSize: "16px 16px",
        }}
      />

      {/* Concentric spiral backdrop + centered alabaster circle CTA */}
      <div className="relative py-20 sm:py-28 flex items-center justify-center overflow-hidden">
        <svg
          viewBox="-380 -380 760 760"
          className="w-[760px] max-w-none h-auto opacity-90 pointer-events-none"
        >
          <defs>
            {footerRings.map((ring, idx) => (
              <path
                key={idx}
                id={`footer-ring-${idx}`}
                d={`M 0, -${ring.r} A ${ring.r},${ring.r} 0 1,1 -0.01,-${ring.r} Z`}
              />
            ))}
          </defs>
          {footerRings.map((ring, idx) => (
            <g
              key={idx}
              style={{
                animation: `spin ${50 - idx * 6}s linear infinite ${idx % 2 === 1 ? "reverse" : "normal"}`,
                transformOrigin: "0px 0px",
              }}
            >
              <text
                fill="#EFECE6"
                fillOpacity={ring.opacity}
                fontSize={ring.size}
                fontFamily="var(--font-mono)"
                letterSpacing="0.2em"
              >
                <textPath href={`#footer-ring-${idx}`} startOffset="0%">
                  {ring.text}
                </textPath>
              </text>
            </g>
          ))}
        </svg>

        {/* Centered Alabaster Circle */}
        <div className="absolute z-10 w-[250px] h-[250px] sm:w-[290px] sm:h-[290px] rounded-full bg-[#EFECE6] text-[#181817] flex flex-col items-center justify-center text-center p-6 shadow-[0_20px_60px_rgba(0,0,0,0.45)]">
          <h2 className="text-2xl sm:text-[28px] font-medium tracking-[-0.025em] leading-[1.15] mb-5">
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
      <div className="relative w-full h-14 flex items-end overflow-hidden">
        <div className="w-full grid grid-cols-16 sm:grid-cols-32 items-end">
          {skylineHeights.map((h, i) => (
            <div key={i} className="relative flex flex-col items-center justify-end">
              <div
                className="w-full bg-[#EFECE6]"
                style={{ height: `${h}px` }}
              />
              {i % 4 === 1 && (
                <div className="absolute -top-2 w-1.5 h-1.5 bg-[#EFECE6] opacity-70" />
              )}
              {i % 9 === 2 && (
                <div className="absolute top-2 w-1.5 h-1.5 bg-[#141413]" />
              )}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

export function LandingPage() {
  const [openCase, setOpenCase] = useState(0);

  return (
    <div className="min-h-screen bg-[#EFECE6] font-sans text-[#181817] selection:bg-[#181817] selection:text-[#EFECE6] antialiased">
      {/* ─── CLEAN EDITORIAL TOP NAVBAR (Distinct from Reference Pill) ─── */}
      <header className="sticky top-0 z-50 bg-[#EFECE6]/92 backdrop-blur-md border-b border-[#DCD8CE]">
        <div className="max-w-[1440px] mx-auto px-6 sm:px-10 h-14 flex items-center justify-between gap-4">
          <div className="flex items-center gap-4">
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
        className="grid grid-cols-1 lg:grid-cols-2 min-h-[calc(100vh-56px)] border-b border-[#DCD8CE]"
      >
        {/* Left Alabaster Editorial Column */}
        <div className="flex flex-col justify-between px-6 sm:px-12 lg:px-16 py-10 lg:py-12">
          <div />

          <div className="max-w-[480px] space-y-6 my-auto py-8">
            <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-[3px] bg-[#E3E0D8] font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-[#181817]">
              <span className="w-1.5 h-1.5 rounded-full bg-[#F26522]" />
              <span>Monolith · Audit Telemetry</span>
            </div>

            <h1 className="text-4xl sm:text-5xl lg:text-[54px] font-semibold tracking-[-0.03em] leading-[1.04] text-[#181817]">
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

          <a
            href="#ledger"
            className="inline-flex items-center gap-2 text-[10px] font-mono font-medium uppercase tracking-[0.14em] text-[#6F6D68] hover:text-[#181817] transition-colors w-fit"
          >
            <span className="w-4 h-4 rounded-full border border-[#CFCBC0] flex items-center justify-center">
              <ArrowDown className="w-2.5 h-2.5" />
            </span>
            <span>Scroll to dive in</span>
          </a>
        </div>

        {/* Right Dark Concentric Spiral Column */}
        <ConcentricSpiralCanvas />
      </section>

      {/* ─── SCROLL-DRIVEN RECEIPT LEDGER ANIMATION ─── */}
      <ReceiptScrollSection />

      {/* ─── INTEGRATION STRIP ─── */}
      <section id="apps" className="max-w-[1320px] mx-auto px-6 sm:px-10 py-16 border-b border-[#DCD8CE]">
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
      <section className="max-w-[1320px] mx-auto px-6 sm:px-10 py-16 border-b border-[#DCD8CE]">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 lg:gap-16 mb-10">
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
            <div key={card.tag} className="p-6 flex flex-col justify-between gap-6">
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
      <section id="use-cases" className="max-w-[1320px] mx-auto px-6 sm:px-10 py-16 sm:py-20">
        <div className="grid grid-cols-1 lg:grid-cols-[0.9fr_1.1fr] gap-12 items-start">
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
                    <p className="pb-4 text-xs sm:text-[13px] text-[#6F6D68] leading-relaxed max-w-[520px] animate-fadeIn">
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
      <footer className="bg-[#EFECE6] text-[#181817] py-14 px-6 sm:px-10">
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
