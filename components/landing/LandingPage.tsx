"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useSession, signIn } from "next-auth/react";
import { ArrowDown, ArrowRight, ArrowUpRight, Minus, Plus } from "lucide-react";
import { MonolithLogo } from "@/components/MonolithLogo";

const GITHUB_ISSUE_URL = "https://github.com/fal3n-4ngel/monolith-dashboard/issues/new/choose";

const NAV_LINKS = [
  { href: "#overview", label: "Overview" },
  { href: "#dataset", label: "Dataset" },
  { href: "#problems", label: "Why Monolith" },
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

const STREAM_SOURCES = [
  { id: "continuum-home", label: "continuum-home", detail: "5 domain tables · expenses, investments, subscriptions, account, watchlist" },
  { id: "chayakudikanpooyalo", label: "Chayakudikanpooyalo", detail: "2 domain tables · orders, sessions" },
  { id: "monolith-dashboard", label: "monolith-dashboard", detail: "1 domain table · report_run, mcp_query" },
  { id: "future-app", label: "next-app", detail: "1 block in apps.json → auto-provisioned" },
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

function SmoothSpiralCanvas({ className = "", showControls = true }: { className?: string; showControls?: boolean }) {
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

      ctx.fillStyle = "rgba(130, 127, 118, 0.2)";
      const step = 20;
      for (let x = step / 2; x < w; x += step) {
        for (let y = step / 2; y < h; y += step) {
          ctx.fillRect(x, y, 1, 1);
        }
      }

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
      className={`relative w-full h-full bg-[#141413] overflow-hidden select-none cursor-pointer ${className}`}
    >
      <canvas ref={canvasRef} className="block w-full h-full" />

      {showControls && (
        <>
          <div className="absolute top-6 right-6 px-2.5 py-1 rounded-[4px] bg-[#1F1F1D]/90 border border-[#333330] font-mono text-[9px] uppercase tracking-[0.16em] text-[#A8A59E] flex items-center gap-2 pointer-events-none">
            <span className="w-1.5 h-1.5 rounded-full bg-[#F26522] animate-pulse" />
            <span>EVENTS.ALL_EVENTS</span>
          </div>

          <div className="absolute bottom-6 right-6 flex items-center gap-2">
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
        </>
      )}
    </div>
  );
}

function StreamConvergenceCanvas({ activeId }: { activeId: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const activeRef = useRef(activeId);

  useEffect(() => {
    activeRef.current = activeId;
  }, [activeId]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let rafId = 0;
    let t = 0;

    const particles = Array.from({ length: 28 }, (_, i) => ({
      lane: i % STREAM_SOURCES.length,
      offset: (i / 28) + (i % 4) * 0.13,
      speed: 0.0032 + (i % 3) * 0.0008,
    }));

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
      t += 1;
      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      ctx.clearRect(0, 0, w, h);

      // Subtle dot grid
      ctx.fillStyle = "rgba(130, 127, 118, 0.18)";
      for (let x = 12; x < w; x += 22) {
        for (let y = 12; y < h; y += 22) {
          ctx.fillRect(x, y, 1, 1);
        }
      }

      const leftX = Math.max(28, w * 0.08);
      const rightX = Math.min(w - 130, w * 0.72);
      const targetY = h / 2;
      const laneSpacing = Math.min(82, (h - 120) / 3.2);
      const startY = targetY - (laneSpacing * (STREAM_SOURCES.length - 1)) / 2;

      const lanePoints = STREAM_SOURCES.map((src, idx) => ({
        src,
        y: startY + idx * laneSpacing,
      }));

      // Draw bezier streams from each app into central BigQuery node
      lanePoints.forEach(({ src, y }) => {
        const isActive = src.id === activeRef.current;
        ctx.beginPath();
        ctx.moveTo(leftX + 132, y);
        const cp1x = leftX + 132 + (rightX - (leftX + 132)) * 0.55;
        const cp2x = leftX + 132 + (rightX - (leftX + 132)) * 0.45;
        ctx.bezierCurveTo(cp1x, y, cp2x, targetY, rightX, targetY);
        ctx.strokeStyle = isActive ? "rgba(242, 101, 34, 0.85)" : "rgba(239, 236, 230, 0.18)";
        ctx.lineWidth = isActive ? 1.8 : 1;
        ctx.stroke();

        // Source app node
        ctx.fillStyle = isActive ? "#EFECE6" : "#1E1E1C";
        ctx.strokeStyle = isActive ? "#F26522" : "#3A3A36";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.roundRect(leftX, y - 16, 132, 32, 4);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = isActive ? "#181817" : "#C8C5BE";
        ctx.font = `600 10px "Geist Mono", ui-monospace, monospace`;
        ctx.textAlign = "left";
        ctx.textBaseline = "middle";
        ctx.fillText(src.label.slice(0, 17), leftX + 10, y);
      });

      // Animate flowing event packets along bezier paths
      for (const p of particles) {
        p.offset = (p.offset + p.speed) % 1;
        const lane = lanePoints[p.lane];
        const isActive = lane.src.id === activeRef.current;
        const u = p.offset;
        const inv = 1 - u;

        const x0 = leftX + 132;
        const y0 = lane.y;
        const cp1x = x0 + (rightX - x0) * 0.55;
        const cp2x = x0 + (rightX - x0) * 0.45;

        const px = inv * inv * inv * x0 + 3 * inv * inv * u * cp1x + 3 * inv * u * u * cp2x + u * u * u * rightX;
        const py = inv * inv * inv * y0 + 3 * inv * inv * u * y0 + 3 * inv * u * u * targetY + u * u * u * targetY;

        ctx.beginPath();
        ctx.arc(px, py, isActive ? 3.2 : 2.1, 0, Math.PI * 2);
        ctx.fillStyle = isActive ? "#F26522" : "rgba(239, 236, 230, 0.55)";
        ctx.fill();
      }

      // Target BigQuery all_events hub
      const pulse = 1 + Math.sin(t * 0.05) * 0.06;
      ctx.beginPath();
      ctx.arc(rightX + 46, targetY, 44 * pulse, 0, Math.PI * 2);
      ctx.strokeStyle = "rgba(242, 101, 34, 0.25)";
      ctx.setLineDash([3, 4]);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.fillStyle = "#EFECE6";
      ctx.beginPath();
      ctx.roundRect(rightX, targetY - 26, 116, 52, 6);
      ctx.fill();

      ctx.fillStyle = "#181817";
      ctx.font = `700 10px "Geist Mono", ui-monospace, monospace`;
      ctx.textAlign = "center";
      ctx.fillText("BIGQUERY", rightX + 58, targetY - 8);
      ctx.fillStyle = "#6F6D68";
      ctx.font = `500 9.5px "Geist Mono", ui-monospace, monospace`;
      ctx.fillText("all_events", rightX + 58, targetY + 9);

      rafId = window.requestAnimationFrame(draw);
    };

    rafId = window.requestAnimationFrame(draw);

    return () => {
      window.removeEventListener("resize", resize);
      window.cancelAnimationFrame(rafId);
    };
  }, []);

  return (
    <div className="relative w-full h-full min-h-[420px] lg:min-h-[540px] bg-[#141413] rounded-[6px] border border-[#2C2C2A] overflow-hidden">
      <canvas ref={canvasRef} className="block w-full h-full" />
      <div className="absolute top-4 left-4 px-2.5 py-1 rounded-[4px] bg-[#1F1F1D]/90 border border-[#333330] font-mono text-[9px] uppercase tracking-[0.14em] text-[#A8A59E] flex items-center gap-2 pointer-events-none">
        <span className="w-1.5 h-1.5 rounded-full bg-[#F26522] animate-pulse" />
        <span>Live Stream Convergence</span>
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
      <div className="relative h-[380px] sm:h-[420px] flex items-center justify-center">
        <SmoothSpiralCanvas showControls={false} />

        {/* Centered Alabaster Circle */}
        <div className="absolute z-10 w-[240px] h-[240px] sm:w-[280px] sm:h-[280px] rounded-full bg-[#EFECE6] text-[#181817] flex flex-col items-center justify-center text-center p-6 shadow-[0_20px_60px_rgba(0,0,0,0.45)]">
          <h2 className="text-2xl sm:text-[26px] font-medium tracking-[-0.025em] leading-[1.15] mb-5">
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
  const [activeStreamId, setActiveStreamId] = useState(STREAM_SOURCES[0].id);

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

      {/* ─── PAGE 1: SPLIT-SCREEN HERO ─── */}
      <section
        id="overview"
        className="grid grid-cols-1 lg:grid-cols-2 min-h-[calc(100vh-56px)] border-b border-[#DCD8CE]"
      >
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
            href="#dataset"
            className="inline-flex items-center gap-2 text-[10px] font-mono font-medium uppercase tracking-[0.14em] text-[#6F6D68] hover:text-[#181817] transition-colors w-fit"
          >
            <span className="w-4 h-4 rounded-full border border-[#CFCBC0] flex items-center justify-center">
              <ArrowDown className="w-2.5 h-2.5" />
            </span>
            <span>Scroll to explore</span>
          </a>
        </div>

        <SmoothSpiralCanvas className="min-h-[440px] lg:min-h-[calc(100vh-56px)]" />
      </section>

      {/* ─── PAGE 2: UNIFIED DATASET WITH LIVE STREAM ANIMATION ─── */}
      <section
        id="dataset"
        className="min-h-[calc(100vh-56px)] flex items-center border-b border-[#DCD8CE]"
      >
        <div className="max-w-[1320px] w-full mx-auto px-6 sm:px-10 py-14 grid grid-cols-1 lg:grid-cols-[0.9fr_1.1fr] gap-10 lg:gap-14 items-center">
          <div className="space-y-7">
            <div className="space-y-3">
              <div className="text-[10px] font-mono font-semibold uppercase tracking-[0.16em] text-[#6F6D68]">
                Unified Dataset
              </div>
              <h2 className="text-3xl sm:text-4xl font-semibold tracking-[-0.025em] leading-[1.1] text-[#181817]">
                Every app&apos;s data, one place to ask.
              </h2>
              <p className="text-xs sm:text-sm text-[#6F6D68] leading-relaxed">
                Each app writes to its own per-domain BigQuery tables, and Monolith unions every stream
                automatically into <code className="font-mono text-xs text-[#181817]">events.all_events</code>.
              </p>
            </div>

            <div className="space-y-2">
              {STREAM_SOURCES.map((src) => {
                const active = src.id === activeStreamId;
                return (
                  <button
                    key={src.id}
                    type="button"
                    onMouseEnter={() => setActiveStreamId(src.id)}
                    onClick={() => setActiveStreamId(src.id)}
                    className={`w-full text-left px-3.5 py-2.5 rounded-[4px] border transition-colors cursor-pointer ${
                      active
                        ? "bg-[#181817] text-[#EFECE6] border-[#181817]"
                        : "bg-[#F7F5F0] text-[#181817] border-[#DCD8CE] hover:border-[#181817]/40"
                    }`}
                  >
                    <div className="flex items-center justify-between font-mono text-xs font-semibold">
                      <span>{src.label}</span>
                      <span className={`w-1.5 h-1.5 rounded-full ${active ? "bg-[#F26522]" : "bg-[#CFCBC0]"}`} />
                    </div>
                    <div className={`text-[11px] mt-0.5 ${active ? "text-[#A8A59E]" : "text-[#6F6D68]"}`}>
                      {src.detail}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <StreamConvergenceCanvas activeId={activeStreamId} />
        </div>
      </section>

      {/* ─── PAGE 3: CONNECTED STACK & WHY MONOLITH ─── */}
      <section
        id="problems"
        className="min-h-[calc(100vh-56px)] flex items-center border-b border-[#DCD8CE]"
      >
        <div className="max-w-[1320px] w-full mx-auto px-6 sm:px-10 py-14 space-y-14">
          {/* Connected Stack */}
          <div>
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
          </div>

          {/* Before Monolith */}
          <div>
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
                continuum-home and Chayakudikanpooyalo each ran fine on their own, but nothing tied them
                together — no shared audit trail, no shared storage, no way to ask one question across both.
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
          </div>
        </div>
      </section>

      {/* ─── PAGE 4: USE CASES ─── */}
      <section
        id="use-cases"
        className="min-h-[80vh] flex items-center"
      >
        <div className="max-w-[1320px] w-full mx-auto px-6 sm:px-10 py-14 grid grid-cols-1 lg:grid-cols-[0.9fr_1.1fr] gap-10 items-start">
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
