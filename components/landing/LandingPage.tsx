"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useSession, signIn } from "next-auth/react";
import { ArrowDown, ArrowRight, ArrowUpRight, Minus, Plus } from "lucide-react";
import { MonolithLogo } from "@/components/MonolithLogo";

const GITHUB_ISSUE_URL = "https://github.com/fal3n-4ngel/monolith-dashboard/issues/new/choose";

const NAV_LINKS = [
  { href: "#overview", label: "Overview" },
  { href: "#apps", label: "Integrations" },
  { href: "#problems", label: "Ledger" },
  { href: "#use-cases", label: "Use Cases" },
  { href: "/docs", label: "Docs" },
];

const TICKER_ITEMS = [
  "NOW STREAMING ACROSS APPS",
  "FAIL-CLOSED VALIDATION",
  "PERMANENT BIGQUERY RETENTION",
  "MULTI-USER MCP ACCESS",
  "ZERO-SECRET OIDC AUTH",
];

const INTEGRATION_BADGES = [
  { name: "continuum-home", role: "Client App", status: "Active" },
  { name: "Chayakudikanpooyalo", role: "Client App", status: "Active" },
  { name: "monolith-api", role: "Ingestion Engine", status: "Core" },
  { name: "monolith-dashboard", role: "Docs & MCP Host", status: "Core" },
  { name: "BigQuery", role: "Data Warehouse", status: "Storage" },
];

const LEDGER_GROUPS = [
  {
    day: "DAY 01",
    total: "~8 HRS",
    rows: [
      { id: "schema", label: "AUDIT SCHEMA + VALIDATION", hours: "~5" },
      { id: "retry", label: "NON-BLOCKING POSTBACK RETRIES", hours: "~3" },
    ],
  },
  {
    day: "DAY 02",
    total: "~8 HRS",
    rows: [
      { id: "oidc", label: "OIDC + ZERO-SECRET SERVICE AUTH", hours: "~4" },
      { id: "bq", label: "BIGQUERY PARTITIONING + VIEWS", hours: "~3" },
      { id: "guard", label: "FAIL-CLOSED PAYLOAD GUARD", hours: "~1" },
    ],
  },
  {
    day: "DAY 03",
    total: "~8 HRS",
    rows: [
      { id: "mcp", label: "MULTI-USER MCP SERVER + TOOLS", hours: "~4" },
      { id: "reports", label: "CROSS-APP CSV REPORT RUNNER", hours: "~2" },
      { id: "rbac", label: "PER-APP SCOPED ACCESS CONTROL", hours: "~2" },
    ],
  },
  {
    day: "EVERY APP",
    total: "0 HRS",
    rows: [
      { id: "ticket", label: "ONE INTEGRATION TICKET TO JOIN", hours: "→" },
    ],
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

const SPIRAL_RINGS = [
  { r: 295, text: "THE AUDIT ARCHITECTURE  ·  EVENT STREAM  ·  BIGQUERY  ·  THE AUDIT ARCHITECTURE  ·  ", size: 11, speed: "72s", reverse: false, opacity: 0.72 },
  { r: 248, text: "FAIL-CLOSED VALIDATION  ·  ZERO-SECRET OIDC  ·  MONOLITH API  ·  ", size: 10.5, speed: "58s", reverse: true, opacity: 0.58 },
  { r: 204, text: "THE AUDIT ARCHITECTURE  ·  MCP TOOLS  ·  PERMANENT RETENTION  ·  ", size: 10, speed: "46s", reverse: false, opacity: 0.68 },
  { r: 162, text: "CONTINUUM-HOME  ·  CHAYAKUDIKANPOOYALO  ·  EVENTS.ALL_EVENTS  ·  ", size: 9.5, speed: "38s", reverse: true, opacity: 0.5 },
  { r: 122, text: "THE AUDIT ARCHITECTURE  ·  POSTBACK  ·  TELEMETRY  ·  ", size: 9, speed: "30s", reverse: false, opacity: 0.62 },
  { r: 84, text: "MONOLITH  ·  AUDIT  ·  STREAM  ·  ", size: 8.5, speed: "22s", reverse: true, opacity: 0.45 },
  { r: 48, text: "MONOLITH  ·  CORE  ·  ", size: 8, speed: "16s", reverse: false, opacity: 0.55 },
];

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
      {/* Subtle radial dot matrix */}
      <div
        className="absolute inset-0 opacity-25 pointer-events-none"
        style={{
          backgroundImage: "radial-gradient(#5A5852 1px, transparent 1px)",
          backgroundSize: "16px 16px",
        }}
      />

      <svg
        viewBox="-340 -340 680 680"
        className={`w-[125%] max-w-[680px] h-auto transition-transform duration-700 ${
          boosted ? "scale-[1.06]" : "group-hover:scale-[1.02]"
        }`}
      >
        <defs>
          {SPIRAL_RINGS.map((ring, idx) => (
            <path
              key={idx}
              id={`spiral-ring-${idx}`}
              d={`M 0, -${ring.r} A ${ring.r},${ring.r} 0 1,1 -0.01,-${ring.r} Z`}
            />
          ))}
        </defs>

        {SPIRAL_RINGS.map((ring, idx) => (
          <g
            key={idx}
            style={{
              animation: `spin ${boosted ? "8s" : ring.speed} linear infinite ${ring.reverse ? "reverse" : "normal"}`,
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
              <textPath href={`#spiral-ring-${idx}`} startOffset="0%">
                {ring.text}
              </textPath>
            </text>
          </g>
        ))}

        {/* Center core marker */}
        <circle cx="0" cy="0" r="4" fill="#F26522" />
        <circle cx="0" cy="0" r="14" fill="none" stroke="#EFECE6" strokeOpacity="0.25" strokeDasharray="2 3" />
      </svg>

      {/* Interactive hint pill */}
      <div className="absolute bottom-6 left-1/2 -translate-x-1/2 lg:left-auto lg:right-6 lg:translate-x-0 flex items-center gap-2">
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

function PixelSkyline() {
  const bars = [
    { h: 28, tag: "01" }, { h: 42, tag: "" }, { h: 34, tag: "OIDC" }, { h: 58, tag: "" },
    { h: 46, tag: "" }, { h: 26, tag: "" }, { h: 64, tag: "STREAM" }, { h: 52, tag: "" },
    { h: 38, tag: "" }, { h: 48, tag: "" }, { h: 74, tag: "BIGQUERY" }, { h: 56, tag: "" },
    { h: 32, tag: "" }, { h: 44, tag: "" }, { h: 62, tag: "MCP" }, { h: 40, tag: "" },
    { h: 30, tag: "" }, { h: 54, tag: "" }, { h: 68, tag: "POSTBACK" }, { h: 44, tag: "" },
    { h: 36, tag: "" }, { h: 50, tag: "" }, { h: 38, tag: "" }, { h: 28, tag: "99" },
  ];

  return (
    <div className="w-full overflow-hidden bg-[#EFECE6] pt-12">
      <div className="grid grid-cols-12 sm:grid-cols-24 items-end gap-[2px] px-1">
        {bars.map((bar, i) => (
          <div key={i} className="flex flex-col items-center">
            {bar.tag && (
              <span className="hidden sm:block font-mono text-[8px] tracking-widest text-[#6F6D68] mb-1.5 uppercase">
                {bar.tag}
              </span>
            )}
            <div
              className="w-full bg-[#141413] relative overflow-hidden"
              style={{ height: `${bar.h}px` }}
            >
              {i % 5 === 2 && (
                <div className="w-1.5 h-1.5 bg-[#EFECE6] mx-auto mt-2 opacity-80" />
              )}
              {i % 7 === 3 && (
                <div className="w-1.5 h-1.5 bg-[#F26522] mx-auto mt-3" />
              )}
            </div>
          </div>
        ))}
      </div>
      <div className="h-10 bg-[#141413] border-t border-[#262624]" />
    </div>
  );
}

function DashboardButton({ compact = false }: { compact?: boolean }) {
  const { status } = useSession();
  const authed = status === "authenticated";
  const label = authed ? "Open Dashboard" : "Get Access";

  const className = compact
    ? "relative inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[4px] bg-[#EFECE6] text-[#181817] hover:bg-white font-mono text-[10px] font-semibold uppercase tracking-wider transition-colors cursor-pointer"
    : "relative inline-flex items-center gap-2 px-4 py-2.5 rounded-[4px] bg-[#181817] text-[#EFECE6] hover:bg-[#2B2B29] font-mono text-[11px] font-semibold uppercase tracking-wider transition-colors cursor-pointer";

  const dot = (
    <span className="w-1.5 h-1.5 rounded-full bg-[#F26522] shrink-0" aria-hidden="true" />
  );

  return authed ? (
    <Link href="/audit" className={className}>
      <span>{label}</span>
      {dot}
    </Link>
  ) : (
    <button
      type="button"
      onClick={() => signIn("google", { callbackUrl: "/audit" })}
      className={className}
    >
      <span>{label}</span>
      {dot}
    </button>
  );
}

export function LandingPage() {
  const [openCase, setOpenCase] = useState(0);
  const [activeLedgerRow, setActiveLedgerRow] = useState("guard");

  return (
    <div className="min-h-screen bg-[#EFECE6] font-sans text-[#181817] selection:bg-[#181817] selection:text-[#EFECE6] antialiased">
      {/* ─── FLOATING DARK PILL NAVBAR ─── */}
      <div className="fixed top-3 left-1/2 -translate-x-1/2 z-50 w-[calc(100%-24px)] max-w-[660px]">
        <div className="rounded-[8px] bg-[#181817]/95 backdrop-blur-md border border-[#2D2D2B] shadow-[0_14px_36px_rgba(20,20,19,0.22)] overflow-hidden">
          <div className="px-3 py-2 flex items-center justify-between gap-3">
            <Link href="/" className="flex items-center gap-2 shrink-0">
              <div className="w-6 h-6 rounded-[4px] bg-[#252523] border border-[#353532] flex items-center justify-center">
                <MonolithLogo size={14} />
              </div>
              <span className="font-mono text-[10px] font-bold uppercase tracking-widest text-[#EFECE6] hidden sm:inline">
                Monolith
              </span>
            </Link>

            <nav className="flex items-center gap-3 sm:gap-5 overflow-x-auto scrollbar-none">
              {NAV_LINKS.map((link) => (
                <a
                  key={link.href}
                  href={link.href}
                  className="text-[10px] font-mono font-medium uppercase tracking-[0.12em] text-[#B8B5AE] hover:text-[#EFECE6] transition-colors whitespace-nowrap"
                >
                  {link.label}
                </a>
              ))}
              <a
                href={GITHUB_ISSUE_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="hidden sm:inline-flex items-center gap-1 text-[10px] font-mono font-medium uppercase tracking-[0.12em] text-[#B8B5AE] hover:text-[#EFECE6] transition-colors whitespace-nowrap"
              >
                <span>Ticket</span>
                <span className="w-1 h-1 rounded-full bg-[#F26522]" />
              </a>
            </nav>

            <DashboardButton compact />
          </div>

          {/* Bottom Ticker Strip inside Pill */}
          <div className="bg-[#EFECE6] text-[#181817] border-t border-[#2D2D2B] py-1 overflow-hidden">
            <div className="flex w-max animate-marquee gap-8 text-[9px] font-mono font-semibold uppercase tracking-[0.16em]">
              {[...TICKER_ITEMS, ...TICKER_ITEMS].map((item, i) => (
                <span key={i} className="flex items-center gap-2 shrink-0">
                  <span className="w-1 h-1 rounded-full bg-[#F26522]" />
                  {item}
                </span>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* ─── SPLIT-SCREEN HERO ─── */}
      <section
        id="overview"
        className="grid grid-cols-1 lg:grid-cols-2 min-h-[calc(100vh-16px)] border-b border-[#DCD8CE]"
      >
        {/* Left Alabaster Editorial Column */}
        <div className="flex flex-col justify-between px-6 sm:px-12 lg:px-16 pt-28 pb-10 lg:pt-32 lg:pb-12">
          <div />

          <div className="max-w-[500px] space-y-6 my-auto py-8">
            <div className="font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-[#6F6D68]">
              Central Audit Telemetry for Every App.
            </div>

            <h1 className="text-4xl sm:text-5xl lg:text-[54px] font-semibold tracking-[-0.03em] leading-[1.04] text-[#181817]">
              The audit trail apps don&apos;t reinvent.
            </h1>

            <p className="text-[13.5px] sm:text-sm text-[#6F6D68] leading-relaxed">
              Every domain event from <code className="font-mono text-xs text-[#181817]">continuum-home</code>,{" "}
              <code className="font-mono text-xs text-[#181817]">Chayakudikanpooyalo</code>, and whatever ships
              next — validated fail-closed, streamed into one permanent BigQuery warehouse, and queryable over
              MCP.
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
            href="#problems"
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

      {/* ─── METRIC + RECEIPT LEDGER SECTION ─── */}
      <section id="problems" className="max-w-[1320px] mx-auto px-6 sm:px-10 py-16 sm:py-24 border-b border-[#DCD8CE]">
        <div className="grid grid-cols-1 lg:grid-cols-[1fr_1.1fr] gap-12 lg:gap-16 items-start">
          {/* Left Big Metric */}
          <div className="space-y-8">
            <div className="space-y-3 max-w-[400px]">
              <h2 className="text-2xl sm:text-3xl font-medium tracking-[-0.025em] leading-[1.15] text-[#181817]">
                Building audit plumbing alone costs you days. Every single time.
              </h2>
              <p className="text-xs sm:text-[13px] text-[#6F6D68] leading-relaxed">
                This is the part nobody quotes for and everybody rebuilds. Days gone before the real product
                work starts.
              </p>
            </div>

            <div className="space-y-3 pt-4">
              <div className="text-7xl sm:text-[96px] font-medium tracking-[-0.04em] leading-none text-[#181817] tabular-nums">
                ~24
              </div>
              <div className="flex items-center gap-2 text-[10px] font-mono uppercase tracking-[0.14em] text-[#6F6D68]">
                <span>Hours saved per project</span>
                <span className="px-1.5 py-0.5 rounded-[3px] bg-[#E3E0D8] text-[#181817] font-semibold">
                  3 FULL DAYS
                </span>
              </div>
            </div>
          </div>

          {/* Right Dashed Receipt / Ledger Card */}
          <div className="relative border border-dashed border-[#CFCBC0] bg-[#F7F5F0]/80 p-5 sm:p-7 font-mono">
            <span className="absolute -top-[9px] -left-[5px] text-xs text-[#9C9990] select-none">+</span>
            <span className="absolute -top-[9px] -right-[5px] text-xs text-[#9C9990] select-none">+</span>
            <span className="absolute -bottom-[9px] -left-[5px] text-xs text-[#9C9990] select-none">+</span>
            <span className="absolute -bottom-[9px] -right-[5px] text-xs text-[#9C9990] select-none">+</span>

            <div className="flex items-center justify-between text-[10px] font-semibold uppercase tracking-[0.16em] text-[#6F6D68] pb-4 border-b border-dashed border-[#CFCBC0]">
              <span>ESTIMATE</span>
              <span>NEVER QUOTED</span>
            </div>

            <div className="divide-y divide-dashed divide-[#DCD8CE]">
              {LEDGER_GROUPS.map((group) => (
                <div key={group.day} className="py-4 space-y-2">
                  <div className="flex items-center justify-between text-[10px] uppercase tracking-[0.14em] text-[#6F6D68]">
                    <span>{group.day}</span>
                    <span>{group.total}</span>
                  </div>
                  <div className="space-y-1">
                    {group.rows.map((row) => {
                      const active = activeLedgerRow === row.id;
                      return (
                        <button
                          key={row.id}
                          type="button"
                          onMouseEnter={() => setActiveLedgerRow(row.id)}
                          onClick={() => setActiveLedgerRow(row.id)}
                          className={`w-full flex items-center gap-2 px-2 py-1 rounded-[3px] text-[11px] uppercase tracking-wider transition-colors text-left cursor-pointer ${
                            active
                              ? "bg-[#181817] text-[#EFECE6]"
                              : "text-[#181817] hover:bg-[#E3E0D8]/60"
                          }`}
                        >
                          <span className="shrink-0">{row.label}</span>
                          <span
                            className={`flex-1 border-b border-dotted ${
                              active ? "border-[#6F6D68]" : "border-[#CFCBC0]"
                            }`}
                          />
                          <span className="shrink-0 tabular-nums">{row.hours}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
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

      {/* ─── PIXEL SKYLINE & FOOTER ─── */}
      <PixelSkyline />

      <footer className="bg-[#141413] text-[#EFECE6] py-8 px-6 sm:px-10 border-t border-[#242422]">
        <div className="max-w-[1320px] mx-auto flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
          <div className="flex items-center gap-2.5">
            <MonolithLogo size={18} />
            <span className="font-mono text-xs font-bold uppercase tracking-widest">Monolith</span>
            <span className="text-[10px] font-mono text-[#8A8780] uppercase tracking-widest ml-2">
              Central Audit Telemetry Engine
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-6 text-[10px] font-mono font-medium uppercase tracking-[0.14em] text-[#8A8780]">
            <a href="#overview" className="hover:text-[#EFECE6] transition-colors">Overview</a>
            <Link href="/docs" className="hover:text-[#EFECE6] transition-colors">Docs</Link>
            <Link href="/terms" className="hover:text-[#EFECE6] transition-colors">Terms</Link>
            <Link href="/privacy" className="hover:text-[#EFECE6] transition-colors">Privacy</Link>
            <a
              href={GITHUB_ISSUE_URL}
              target="_blank"
              rel="noreferrer"
              className="flex items-center gap-1.5 text-[#EFECE6] hover:text-[#F26522] transition-colors"
            >
              Report an Issue <ArrowRight className="w-3 h-3" />
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
