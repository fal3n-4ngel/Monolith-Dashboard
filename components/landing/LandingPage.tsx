"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useSession, signIn } from "next-auth/react";
import { ArrowDown, ArrowUpRight } from "lucide-react";
import { MonolithLogo } from "@/components/MonolithLogo";

const NAV_LINKS = [
  { href: "#overview", label: "Overview" },
  { href: "#dataset", label: "Dataset" },
  { href: "#architecture", label: "Architecture" },
  { href: "/docs", label: "Docs" },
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
  { id: "chaya-orders", group: "CHAYAKUDIKANPOOYALO", groupMeta: "2 TABLES", label: "ORDERS · APP TELEMETRY", target: "BQ", count: 6 },
  { id: "chaya-sessions", group: "CHAYAKUDIKANPOOYALO", groupMeta: "2 TABLES", label: "SESSIONS · USER ACTIVITY", target: "BQ", count: 7 },
  { id: "dash-usage", group: "MONOLITH-DASHBOARD", groupMeta: "2 TABLES", label: "USAGE · REPORTS, MCP & SIGNIN", target: "BQ", count: 8 },
  { id: "dash-admin", group: "MONOLITH-DASHBOARD", groupMeta: "2 TABLES", label: "ADMIN · APPS, KEYS & ROLES", target: "BQ", count: 9 },
  { id: "next", group: "FUTURE APPS", groupMeta: "UI + FIRESTORE", label: "MANAGE APPS → INSTANT KEY + BQ SYNC", target: "ALL", count: 9 },
];

const CAPABILITIES = [
  {
    num: "001",
    title: "Fail-Closed Ingest",
    body: "Events outside each app's Firestore & baseline allowlist are rejected at the door. New domains auto-provision BigQuery tables synchronously.",
  },
  {
    num: "002",
    title: "Per-App Envelope Encryption",
    body: "Sensitive payloads are AES-GCM encrypted per app with HKDF keys wrapped under a master KEK — only Elevated Viewers & Admins can decrypt.",
  },
  {
    num: "003",
    title: "Scoped Audit & RBAC",
    body: "Assign Google users per-app scopes and roles (viewer, elevated_viewer, admin) in /apps, with parameterized BigQuery CSV reports.",
  },
  {
    num: "004",
    title: "Agent-Ready Over MCP",
    body: "AI agents connect to /api/mcp with per-identity bearer scoping to query telemetry and inspect audit history directly inside the IDE.",
  },
];

function DashboardButton({ size = "md" }: { size?: "sm" | "md" }) {
  const { status } = useSession();
  const authed = status === "authenticated";
  const label = authed ? "Open Dashboard" : "Get Started";

  const sizeCls = size === "sm" ? "px-3 py-1.5 text-[10px]" : "px-4 py-2.5 text-[11px]";
  const cls = `inline-flex items-center gap-2 rounded-[4px] bg-[#181817] text-[#EFECE6] hover:bg-[#2B2B29] font-mono font-semibold uppercase tracking-wider transition-colors cursor-pointer ${sizeCls}`;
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

function SmoothSpiralCanvas({
  className = "",
  showControls = true,
  fillWide = false,
}: {
  className?: string;
  showControls?: boolean;
  fillWide?: boolean;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const boostedRef = useRef(false);
  const visibleRef = useRef(true);
  const [boosted, setBoosted] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    const wrap = wrapRef.current;
    if (!canvas || !wrap) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const io = new IntersectionObserver(
      ([entry]) => {
        visibleRef.current = entry.isIntersecting;
      },
      { threshold: 0.02 }
    );
    io.observe(wrap);

    let rafId = 0;
    let angle = 0;
    let speed = 0.002;

    const rings = [
      { r: 85, text: "MONOLITH  ·  AUDIT  ·  STREAM  ·  ", speed: 1.5, alpha: 0.55 },
      { r: 135, text: "CONTINUUM-HOME  ·  CHAYAKUDIKANPOOYALO  ·  ", speed: -1.1, alpha: 0.68 },
      { r: 185, text: "EVENTS.ALL_EVENTS  ·  BIGQUERY  ·  MCP SERVER  ·  ", speed: 0.85, alpha: 0.78 },
      { r: 238, text: "FAIL-CLOSED INGEST  ·  PER-APP SCOPING  ·  POSTBACK  ·  ", speed: -0.65, alpha: 0.62 },
      { r: 292, text: "EVERY APP'S DATA  ·  ONE PLACE TO ASK  ·  MONOLITH  ·  ", speed: 0.5, alpha: 0.75 },
      { r: 348, text: "OIDC AUTH  ·  CSV REPORTS  ·  AUDIT ARCHITECTURE  ·  ", speed: -0.4, alpha: 0.5 },
      { r: 406, text: "CONTINUUM-HOME  ·  MONOLITH-API  ·  EVENTS.ALL_EVENTS  ·  ", speed: 0.32, alpha: 0.38 },
    ];

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = wrap.clientWidth;
      const h = wrap.clientHeight;
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(wrap);

    const draw = () => {
      rafId = window.requestAnimationFrame(draw);
      if (!visibleRef.current) return;

      const w = wrap.clientWidth;
      const h = wrap.clientHeight;
      if (w === 0 || h === 0) return;
      const cx = w / 2;
      const cy = h / 2;

      const targetSpeed = boostedRef.current ? 0.011 : 0.002;
      speed += (targetSpeed - speed) * 0.08;
      angle += speed;

      ctx.clearRect(0, 0, w, h);

      ctx.fillStyle = "rgba(130, 127, 118, 0.2)";
      const step = 22;
      for (let x = step / 2; x < w; x += step) {
        for (let y = step / 2; y < h; y += step) {
          ctx.fillRect(x, y, 1, 1);
        }
      }

      const scale = fillWide ? Math.max(w * 0.42, h) / 560 : Math.min(w, h) / 620;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.font = `600 ${Math.max(8.5, Math.round(10.5 * Math.min(Math.max(scale, 0.78), 1.35)))}px "Geist Mono", ui-monospace, monospace`;

      for (const ring of rings) {
        const radius = ring.r * Math.max(scale, 0.62);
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
      ctx.arc(cx, cy, 46 * Math.max(scale, 0.72), 0, Math.PI * 2);
      ctx.strokeStyle = "rgba(239, 236, 230, 0.25)";
      ctx.setLineDash([2, 3]);
      ctx.stroke();
      ctx.setLineDash([]);
    };

    rafId = window.requestAnimationFrame(draw);

    return () => {
      io.disconnect();
      ro.disconnect();
      window.cancelAnimationFrame(rafId);
    };
  }, [fillWide]);

  const setHold = (val: boolean) => {
    boostedRef.current = val;
    setBoosted(val);
  };

  return (
    <div
      ref={wrapRef}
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
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
            <MonolithLogo size={64} />
          </div>

          <div className="absolute top-4 right-4 sm:top-6 sm:right-6 px-2.5 py-1 rounded-[4px] bg-[#1F1F1D]/90 border border-[#333330] font-mono text-[9px] uppercase tracking-[0.16em] text-[#A8A59E] flex items-center gap-2 pointer-events-none">
            <span className="w-1.5 h-1.5 rounded-full bg-[#F26522] animate-pulse" />
            <span>EVENTS.ALL_EVENTS</span>
          </div>

          <div className="absolute bottom-4 right-4 sm:bottom-6 sm:right-6 flex items-center gap-2">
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

function ReceiptCard({
  rowRefs,
  slotRef,
}: {
  rowRefs?: React.MutableRefObject<(HTMLDivElement | null)[]>;
  slotRef?: React.RefObject<HTMLDivElement | null>;
}) {
  const groups: { group: string; groupMeta: string; items: { row: LedgerRow; idx: number }[] }[] = [];
  LEDGER_ROWS.forEach((row, idx) => {
    const last = groups[groups.length - 1];
    if (last && last.group === row.group) {
      last.items.push({ row, idx });
    } else {
      groups.push({ group: row.group, groupMeta: row.groupMeta, items: [{ row, idx }] });
    }
  });

  return (
    <div className="flex flex-col items-stretch w-full">
      <div className="relative rounded-xl border border-dashed border-[#CFCBC0] bg-[#FDFCFA]/95 p-4 sm:p-6 font-mono shadow-[0_12px_36px_rgba(24,24,23,0.06)]">
        <span className="absolute -top-[9px] -left-[5px] text-xs text-[#9C9990] select-none">+</span>
        <span className="absolute -top-[9px] -right-[5px] text-xs text-[#9C9990] select-none">+</span>
        <span className="absolute -bottom-[9px] -left-[5px] text-xs text-[#9C9990] select-none">+</span>
        <span className="absolute -bottom-[9px] -right-[5px] text-xs text-[#9C9990] select-none">+</span>

        <div className="flex items-center justify-between text-[10px] font-semibold uppercase tracking-[0.16em] text-[#6F6D68] pb-3 border-b border-dashed border-[#CFCBC0]">
          <span>SOURCE TABLES</span>
          <span className="px-2 py-0.5 rounded bg-[#EFECE6] text-[#181817]">→ EVENTS.ALL_EVENTS</span>
        </div>

        <div className="divide-y divide-dashed divide-[#DCD8CE]">
          {groups.map((g) => (
            <div key={g.group} className="py-2.5 space-y-1">
              <div className="flex items-center justify-between text-[9.5px] uppercase tracking-[0.14em] text-[#6F6D68]">
                <span>{g.group}</span>
                <span>{g.groupMeta}</span>
              </div>
              <div className="space-y-0.5">
                {g.items.map(({ row, idx }) => (
                  <div
                    key={row.id}
                    ref={(el) => {
                      if (rowRefs) rowRefs.current[idx] = el;
                    }}
                    className="flex items-center gap-2 px-2 py-1 rounded-[2px] text-[10px] sm:text-[11px] uppercase tracking-wider transition-[opacity,transform] duration-200 will-change-transform"
                  >
                    <span className="truncate">{row.label}</span>
                    <span className="flex-1 border-b border-dotted border-current/25 min-w-[12px]" />
                    <span className="shrink-0 tabular-nums px-1.5 py-0.5 rounded bg-[#EFECE6]/80 text-[#181817] text-[9px] font-semibold">
                      {row.target}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>

      {slotRef && (
        <div
          ref={slotRef}
          className="relative h-[2px] bg-[#181817] mx-[-8px] transition-opacity duration-200"
        >
          <span className="absolute right-8 -top-[3px] w-4 h-[5px] bg-[#181817]" />
        </div>
      )}
    </div>
  );
}

/**
 * Responsive Hero -> Portal Zoom -> Unified Dataset:
 * - Mobile / Tablet (< lg): Clean stacked responsive sections (Hero + Spiral, then Dataset + Receipt)
 * - Desktop (lg+): GPU-composited sticky portal circle zoom + row-by-row receipt reveal
 */
function HeroToDatasetSequence() {
  const trackRef = useRef<HTMLDivElement>(null);
  const heroLeftRef = useRef<HTMLDivElement>(null);
  const spiralWrapRef = useRef<HTMLDivElement>(null);
  const portalMaskRef = useRef<HTMLDivElement>(null);
  const portalContentRef = useRef<HTMLDivElement>(null);
  const counterRef = useRef<HTMLDivElement>(null);
  const slotRef = useRef<HTMLDivElement>(null);
  const rowRefs = useRef<(HTMLDivElement | null)[]>([]);

  useEffect(() => {
    let rafId = 0;
    let targetProgress = 0;
    let currentProgress = -1;

    const computeTarget = () => {
      if (window.innerWidth < 1024) return 0;
      const track = trackRef.current;
      if (!track) return 0;
      const rect = track.getBoundingClientRect();
      const total = track.offsetHeight - window.innerHeight;
      if (total <= 0) return 0;
      return Math.min(Math.max(-rect.top / total, 0), 1);
    };

    const applyProgress = (progress: number) => {
      // Stage 1 (0.00 -> 0.28): Spiral expands from 50% to 100% full screen; hero left fades out
      const expandT = Math.min(progress / 0.28, 1);
      const easeExpand =
        expandT < 0.5 ? 4 * expandT * expandT * expandT : 1 - Math.pow(-2 * expandT + 2, 3) / 2;

      if (heroLeftRef.current) {
        const leftAlpha = Math.max(0, 1 - Math.max(0, (expandT - 0.25) / 0.75));
        heroLeftRef.current.style.opacity = String(leftAlpha);
        heroLeftRef.current.style.transform = `translate3d(${-easeExpand * 48}px, 0, 0)`;
      }

      if (spiralWrapRef.current) {
        spiralWrapRef.current.style.width = `${50 + easeExpand * 50}%`;
      }

      // Stage 2 (0.24 -> 0.54): Crisp slanted-monolith polygon expands from center to fill screen
      const portalT = Math.min(Math.max((progress - 0.24) / 0.3, 0), 1);
      const easePortal =
        portalT < 0.5 ? 4 * portalT * portalT * portalT : 1 - Math.pow(-2 * portalT + 2, 3) / 2;

      if (portalMaskRef.current) {
        const w = easePortal * 55;
        const hTop = easePortal * 95;
        const hRight = easePortal * 68;
        const hBot = easePortal * 80;
        portalMaskRef.current.style.clipPath = `polygon(calc(50% - ${w}vmax) calc(50% - ${hTop}vmax), calc(50% + ${w}vmax) calc(50% - ${hRight}vmax), calc(50% + ${w}vmax) calc(50% + ${hBot}vmax), calc(50% - ${w}vmax) calc(50% + ${hBot}vmax))`;
        portalMaskRef.current.style.pointerEvents = portalT > 0.65 ? "auto" : "none";
      }

      if (portalContentRef.current) {
        const contentAlpha = Math.min(Math.max((portalT - 0.32) / 0.32, 0), 1);
        portalContentRef.current.style.opacity = String(contentAlpha);
      }

      // Stage 3 (0.58 -> 0.94): Receipt rows reveal smoothly inside the alabaster page
      const receiptT = Math.min(Math.max((progress - 0.58) / 0.36, 0), 1);
      const visibleRows = Math.min(
        LEDGER_ROWS.length,
        Math.max(1, Math.floor(1 + receiptT * LEDGER_ROWS.length))
      );

      if (counterRef.current) {
        const count = LEDGER_ROWS[visibleRows - 1]?.count ?? 1;
        counterRef.current.textContent = String(count).padStart(2, "0");
      }

      if (slotRef.current) {
        slotRef.current.style.opacity = visibleRows < LEDGER_ROWS.length ? "1" : "0";
      }

      for (let i = 0; i < LEDGER_ROWS.length; i++) {
        const rowEl = rowRefs.current[i];
        if (!rowEl) continue;
        const isShown = i < visibleRows;
        const isLatest = i === visibleRows - 1 && visibleRows < LEDGER_ROWS.length;
        rowEl.style.opacity = isShown ? "1" : "0";
        rowEl.style.transform = isShown ? "translate3d(0,0,0)" : "translate3d(0,8px,0)";
        rowEl.style.backgroundColor = isLatest ? "#181817" : "transparent";
        rowEl.style.color = isLatest ? "#EFECE6" : "#181817";
      }
    };

    const tick = () => {
      rafId = 0;
      if (window.innerWidth < 1024) return;
      if (currentProgress < 0) {
        currentProgress = targetProgress;
      } else {
        currentProgress += (targetProgress - currentProgress) * 0.1;
      }

      applyProgress(currentProgress);

      if (Math.abs(targetProgress - currentProgress) > 0.0008) {
        rafId = window.requestAnimationFrame(tick);
      } else {
        currentProgress = targetProgress;
        applyProgress(currentProgress);
      }
    };

    const onScroll = () => {
      targetProgress = computeTarget();
      if (!rafId) rafId = window.requestAnimationFrame(tick);
    };

    targetProgress = computeTarget();
    currentProgress = targetProgress;
    applyProgress(currentProgress);

    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll, { passive: true });

    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, []);

  return (
    <>
      {/* Mobile / Tablet Responsive Layout (< lg) */}
      <div className="lg:hidden">
        <section id="overview" className="border-b border-[#DCD8CE]">
          <div className="px-6 sm:px-10 py-10 space-y-6">
            <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-[3px] bg-[#E3E0D8] font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-[#181817]">
              <span className="w-1.5 h-1.5 rounded-full bg-[#F26522]" />
              <span>Monolith · Audit Telemetry</span>
            </div>

            <h1 className="text-[clamp(2rem,7vw,3rem)] font-semibold tracking-[-0.03em] leading-[1.06] text-[#181817]">
              One audit trail for every app you ship.
            </h1>

            <p className="text-sm text-[#6F6D68] leading-relaxed">
              Monolith collects every domain event from{" "}
              <code className="font-mono text-xs text-[#181817]">continuum-home</code>,{" "}
              <code className="font-mono text-xs text-[#181817]">Chayakudikanpooyalo</code>, and your next
              app into a single BigQuery warehouse — so you have one place to inspect history and run
              reports.
            </p>

            <div className="flex flex-wrap items-center gap-2.5">
              <DashboardButton />
              <Link
                href="/docs"
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-[4px] bg-[#E3E0D8] hover:bg-[#D8D4CA] text-[#181817] font-mono text-[11px] font-semibold uppercase tracking-wider transition-colors"
              >
                Read Docs
              </Link>
            </div>
          </div>

          <div className="h-[320px] sm:h-[380px]">
            <SmoothSpiralCanvas />
          </div>
        </section>

        <section id="dataset" className="px-6 sm:px-10 py-14 space-y-8 border-b border-[#DCD8CE]">
          <div className="space-y-3">
            <h2 className="text-2xl sm:text-3xl font-medium tracking-[-0.025em] leading-[1.12] text-[#181817]">
              Every app&apos;s data, one place to ask.
            </h2>
            <p className="text-xs sm:text-sm text-[#6F6D68] leading-relaxed">
              Each app used to keep its own history in its own silo. Monolith unions every app and domain
              table into one BigQuery dataset.
            </p>
            <div className="pt-2 flex items-baseline gap-4">
              <span className="text-5xl font-medium tracking-[-0.04em] tabular-nums text-[#181817]">08</span>
              <span className="px-2 py-0.5 rounded-[3px] bg-[#E3E0D8] text-[10px] font-mono uppercase tracking-[0.12em] text-[#181817] font-semibold">
                1 DATASET · EVENTS.ALL_EVENTS
              </span>
            </div>
          </div>
          <ReceiptCard />
        </section>
      </div>

      {/* Desktop Portal Choreography (lg+) */}
      <section id="overview" ref={trackRef} className="hidden lg:block relative h-[320vh] bg-[#EFECE6]">
        <div id="dataset-anchor" className="absolute top-[60%] left-0 w-px h-px pointer-events-none" />
        <div className="sticky top-14 h-[calc(100dvh-56px)] w-full overflow-hidden">
          {/* Layer 1: Hero Left Editorial */}
          <div
            ref={heroLeftRef}
            className="relative z-10 w-1/2 h-full flex flex-col justify-between px-12 xl:px-16 py-8 xl:py-10 will-change-transform"
          >
            <div className="flex items-center justify-between text-[10px] font-mono uppercase tracking-[0.16em] text-[#6F6D68] border-b border-dashed border-[#CFCBC0] pb-3">
              <span>SPEC // AUDIT TELEMETRY</span>
              <span>BIGQUERY · FIRESTORE · MCP</span>
            </div>
            <div className="max-w-[500px] space-y-6 my-auto">
              <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-[3px] bg-[#E3E0D8] font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-[#181817]">
                <span className="w-1.5 h-1.5 rounded-full bg-[#F26522]" />
                <span>Monolith · Audit Telemetry</span>
              </div>

              <h1 className="text-[clamp(2.5rem,3.8vw,3.5rem)] font-semibold tracking-[-0.03em] leading-[1.04] text-[#181817]">
                One audit trail for every app you ship.
              </h1>

              <p className="text-[clamp(0.85rem,1vw,0.95rem)] text-[#6F6D68] leading-relaxed">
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
              href="#dataset-anchor"
              className="inline-flex items-center gap-2 text-[10px] font-mono font-medium uppercase tracking-[0.14em] text-[#6F6D68] hover:text-[#181817] transition-colors w-fit group"
            >
              <span className="w-4 h-4 rounded-full border border-[#CFCBC0] group-hover:border-[#181817] flex items-center justify-center transition-colors">
                <ArrowDown className="w-2.5 h-2.5 group-hover:translate-y-0.5 transition-transform" />
              </span>
              <span>Scroll to dive in</span>
            </a>
          </div>

          {/* Layer 2: Right Spiral Canvas (expands from 50% -> 100%) */}
          <div
            ref={spiralWrapRef}
            className="absolute top-0 right-0 h-full w-1/2 z-20 will-change-[width]"
          >
            <SmoothSpiralCanvas />
          </div>

          {/* Layer 3: Expanding Slanted-Monolith Polygon Portal -> Unified Dataset */}
          <div
            id="dataset"
            ref={portalMaskRef}
            style={{ clipPath: "polygon(50% 50%, 50% 50%, 50% 50%, 50% 50%)", pointerEvents: "none" }}
            className="absolute inset-0 z-30 bg-[#EFECE6] flex items-center will-change-[clip-path]"
          >
            <div
              ref={portalContentRef}
              style={{ opacity: 0 }}
              className="max-w-[1320px] w-full mx-auto px-10 xl:px-14 grid grid-cols-[0.95fr_1.05fr] gap-12 xl:gap-16 items-center will-change-[opacity]"
            >
              <div className="space-y-6">
                <div className="space-y-3 max-w-[420px]">
                  <h2 className="text-[clamp(1.75rem,2.6vw,2.4rem)] font-medium tracking-[-0.025em] leading-[1.12] text-[#181817]">
                    Every app&apos;s data, one place to ask.
                  </h2>
                  <p className="text-[clamp(0.8rem,0.95vw,0.9rem)] text-[#6F6D68] leading-relaxed">
                    Each app used to keep its own history in its own silo. Monolith unions every app and
                    domain table into one BigQuery dataset — so cross-app reports hit one source of truth.
                  </p>
                </div>

                <div className="space-y-3 pt-1">
                  <div
                    ref={counterRef}
                    className="text-[clamp(4.25rem,6.5vw,6.25rem)] font-medium tracking-[-0.045em] leading-none text-[#181817] tabular-nums"
                  >
                    01
                  </div>
                  <div className="flex items-center gap-2 text-[10px] font-mono uppercase tracking-[0.14em] text-[#6F6D68]">
                    <span>Streams unioned into</span>
                    <span className="px-1.5 py-0.5 rounded-[3px] bg-[#E3E0D8] text-[#181817] font-semibold">
                      1 DATASET · EVENTS.ALL_EVENTS
                    </span>
                  </div>
                </div>
              </div>

              <ReceiptCard rowRefs={rowRefs} slotRef={slotRef} />
            </div>
          </div>
        </div>
      </section>
    </>
  );
}

function AsciiSphereCanvas() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const visibleRef = useRef(true);

  useEffect(() => {
    const canvas = canvasRef.current;
    const wrap = wrapRef.current;
    if (!canvas || !wrap) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const io = new IntersectionObserver(
      ([entry]) => {
        visibleRef.current = entry.isIntersecting;
      },
      { threshold: 0.05 }
    );
    io.observe(wrap);

    let rafId = 0;
    let rot = 0;
    const chars = "MONOLITH·BIGQUERY·OIDC·MCP·ALL_EVENTS·";

    const points: { lat: number; lon: number; ch: string }[] = [];
    const rings = 18;
    for (let i = 1; i < rings; i++) {
      const lat = (i / rings) * Math.PI - Math.PI / 2;
      const cols = Math.max(8, Math.round(Math.cos(lat) * 38));
      for (let j = 0; j < cols; j++) {
        const lon = (j / cols) * Math.PI * 2;
        points.push({
          lat,
          lon,
          ch: chars[(i * 7 + j) % chars.length],
        });
      }
    }

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = wrap.clientWidth;
      const h = wrap.clientHeight;
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(wrap);

    const draw = () => {
      rafId = window.requestAnimationFrame(draw);
      if (!visibleRef.current) return;

      const w = wrap.clientWidth;
      const h = wrap.clientHeight;
      if (w === 0 || h === 0) return;

      rot += 0.0045;
      ctx.clearRect(0, 0, w, h);

      const cx = w / 2;
      const cy = h / 2;
      const r = Math.min(w, h) * 0.4;

      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.font = `600 10px "Geist Mono", ui-monospace, monospace`;

      for (const pt of points) {
        const lon = pt.lon + rot;
        const x = Math.cos(pt.lat) * Math.sin(lon);
        const y = Math.sin(pt.lat);
        const z = Math.cos(pt.lat) * Math.cos(lon);
        if (z < -0.15) continue;

        const alpha = Math.max(0.08, Math.min(0.85, (z + 0.25) * 0.72));
        ctx.fillStyle = pt.ch === "·" ? `rgba(242, 101, 34, ${alpha})` : `rgba(239, 236, 230, ${alpha})`;
        ctx.fillText(pt.ch, cx + x * r, cy + y * r);
      }
    };

    rafId = window.requestAnimationFrame(draw);

    return () => {
      io.disconnect();
      ro.disconnect();
      window.cancelAnimationFrame(rafId);
    };
  }, []);

  return (
    <div ref={wrapRef} className="relative w-full h-[300px] sm:h-[380px] lg:h-[420px]">
      <canvas ref={canvasRef} className="block w-full h-full" />
    </div>
  );
}

function PixelTransition({ invert = false }: { invert?: boolean }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const wrap = wrapRef.current;
    if (!canvas || !wrap) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const draw = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = wrap.clientWidth;
      const h = wrap.clientHeight;
      if (w === 0 || h === 0) return;
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const bg = invert ? "#141413" : "#EFECE6";
      const fg = invert ? "#EFECE6" : "#141413";
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      const cell = 6;
      const cols = Math.ceil(w / cell);
      const rows = Math.ceil(h / cell);
      const glyphs = "01·:/";

      ctx.font = `600 7px "Geist Mono", ui-monospace, monospace`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";

      for (let c = 0; c < cols; c++) {
        // Organic skyline wave using deterministic sine harmonics
        const wave =
          0.42 +
          0.22 * Math.sin(c * 0.14) +
          0.14 * Math.sin(c * 0.37 + 1.1) +
          0.08 * Math.cos(c * 0.71);
        const solidRow = Math.floor(rows * (1 - wave));

        for (let r = 0; r < rows; r++) {
          const hash = Math.abs(Math.sin(c * 12.9898 + r * 78.233) * 43758.5453) % 1;
          if (r >= solidRow) {
            // Solid region with tiny scattered cutouts
            if (r === solidRow && hash < 0.25) continue;
            if (r === solidRow + 1 && hash < 0.08) continue;
            ctx.fillStyle = fg;
            ctx.fillRect(c * cell, r * cell, cell, cell);
          } else if (r >= solidRow - 3 && hash < 0.28 - (solidRow - r) * 0.07) {
            ctx.fillStyle = fg;
            if (hash < 0.09) {
              ctx.fillText(glyphs[(c + r) % glyphs.length], c * cell + cell / 2, r * cell + cell / 2);
            } else {
              ctx.fillRect(c * cell, r * cell, cell - 1, cell - 1);
            }
          }
        }
      }
    };

    draw();
    const ro = new ResizeObserver(draw);
    ro.observe(wrap);
    return () => ro.disconnect();
  }, [invert]);

  return (
    <div ref={wrapRef} className="relative w-full h-14 sm:h-16 overflow-hidden">
      <canvas ref={canvasRef} className="block w-full h-full" />
    </div>
  );
}

export function LandingPage() {
  return (
    <div className="min-h-screen bg-[#EFECE6] font-sans text-[#181817] selection:bg-[#181817] selection:text-[#EFECE6] antialiased">
      {/* ─── TOP NAVBAR ─── */}
      <header className="sticky top-0 z-50 bg-[#EFECE6]/92 backdrop-blur-md border-b border-[#DCD8CE]">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-10 h-14 flex items-center justify-between gap-4">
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
            {NAV_LINKS.map((link) => {
              const href = link.href === "#dataset" ? "#dataset-anchor" : link.href;
              return (
                <a
                  key={link.href}
                  href={href}
                  className="font-mono text-[11px] font-medium uppercase tracking-[0.12em] text-[#6F6D68] hover:text-[#181817] transition-colors"
                >
                  {link.label}
                </a>
              );
            })}
          </nav>

          <div className="flex items-center gap-2.5 sm:gap-3">
            <Link
              href="/docs"
              className="sm:hidden inline-flex items-center font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-[#6F6D68] hover:text-[#181817] transition-colors"
            >
              Docs
            </Link>
            <Link
              href="/apps"
              className="hidden sm:inline-flex items-center gap-1 font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-[#6F6D68] hover:text-[#181817] transition-colors"
            >
              <span>Manage Apps</span>
              <ArrowUpRight className="w-3 h-3" />
            </Link>
            <DashboardButton size="sm" />
          </div>
        </div>
      </header>

      {/* ─── PAGE 1 -> PORTAL ZOOM -> PAGE 2 DATASET ─── */}
      <HeroToDatasetSequence />

      {/* ─── SINGLE MINIMAL DARK ARCHITECTURE SECTION + 3D ASCII SPHERE ─── */}
      <PixelTransition />

      <section id="architecture" className="bg-[#141413] text-[#EFECE6] py-16 sm:py-24">
        <div className="max-w-[1320px] mx-auto px-6 sm:px-10 space-y-14">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-10 lg:gap-12 items-center">
            <div className="space-y-5">
              <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-[3px] bg-[#1F1F1D] border border-[#2E2E2B] font-mono text-[10px] uppercase tracking-[0.14em] text-[#A8A59E]">
                <span className="w-1.5 h-1.5 rounded-full bg-[#F26522]" />
                <span>Architecture</span>
              </div>
              <h2 className="text-[clamp(1.75rem,3vw,2.6rem)] font-semibold tracking-[-0.025em] leading-[1.1]">
                Every event already structured.
                <br />
                So you can ask across every app.
              </h2>
              <p className="text-xs sm:text-sm text-[#A8A59E] leading-relaxed max-w-[480px]">
                Apps fire-and-forget domain events to <code className="font-mono text-[#EFECE6]">monolith-api</code>.
                Monolith manages the Firestore app &amp; role control plane, per-app envelope encryption,
                BigQuery table provisioning, Discord alerts, CSV reports, and MCP tools.
              </p>

              <div className="flex flex-wrap gap-2 pt-1 font-mono text-[10px] uppercase tracking-wider">
                <span className="px-2.5 py-1 rounded bg-[#1F1F1D] border border-[#2E2E2B] text-[#D8D4CA]">
                  UI Onboarding · /apps
                </span>
                <span className="px-2.5 py-1 rounded bg-[#1F1F1D] border border-[#2E2E2B] text-[#D8D4CA]">
                  3-Tier RBAC
                </span>
                <span className="px-2.5 py-1 rounded bg-[#1F1F1D] border border-[#2E2E2B] text-[#D8D4CA]">
                  Discord SEV-1 &amp; Admin Alerts
                </span>
              </div>
            </div>

            <AsciiSphereCanvas />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 border-t border-[#2A2A27] pt-8 gap-4">
            {CAPABILITIES.map((cap) => (
              <div
                key={cap.num}
                className="p-5 rounded-xl border border-[#262623] bg-[#191917]/80 hover:border-[#3A3A35] hover:bg-[#1E1E1C] transition-colors space-y-2.5"
              >
                <div className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#D8D4CA]">
                  <span className="text-[#F26522] mr-1.5">{cap.num} /</span>
                  {cap.title}
                </div>
                <p className="text-xs text-[#9C9990] leading-relaxed">{cap.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ─── DARK SPIRAL CTA + SKYLINE DISSOLVE ─── */}
      <section className="relative bg-[#141413] overflow-hidden border-t border-[#242422]">
        <div className="relative h-[420px] sm:h-[500px] flex items-center justify-center">
          <SmoothSpiralCanvas showControls={false} fillWide />

          <div className="absolute z-10 w-[230px] h-[230px] sm:w-[270px] sm:h-[270px] rounded-full bg-[#EFECE6] text-[#181817] flex flex-col items-center justify-center text-center p-6 shadow-[0_20px_60px_rgba(0,0,0,0.45)]">
            <div className="mb-3">
              <MonolithLogo size={28} slabColor="#181817" />
            </div>
            <h2 className="text-xl sm:text-[26px] font-medium tracking-[-0.025em] leading-[1.15] mb-4">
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
        <PixelTransition invert />
      </section>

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
              <Link href="/apps" className="hover:text-[#F26522] transition-colors w-fit">Manage Apps</Link>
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
        <div className="max-w-[1320px] mx-auto mt-10 pt-5 border-t border-[#DCD8CE] flex flex-wrap items-center justify-between gap-2 font-mono text-[10px] uppercase tracking-[0.12em] text-[#8C8982]">
          <span>monolith.adithyakrishnan.com</span>
          <span>Cloud Run · BigQuery · Firestore · Next.js</span>
        </div>
      </footer>
    </div>
  );
}
