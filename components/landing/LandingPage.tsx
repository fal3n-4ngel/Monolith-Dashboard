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
  { href: "#architecture", label: "Architecture" },
  { href: "#use-cases", label: "Use Cases" },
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
  { id: "chaya", group: "CHAYAKUDIKANPOOYALO", groupMeta: "2 TABLES", label: "ORDERS + SESSIONS · APP TELEMETRY", target: "BQ", count: 7 },
  { id: "dash", group: "MONOLITH-DASHBOARD", groupMeta: "1 TABLE", label: "REPORT_RUN + MCP_QUERY · USAGE", target: "BQ", count: 8 },
  { id: "next", group: "FUTURE APPS", groupMeta: "1 CONFIG", label: "APPS.JSON → AUTO-PROVISIONED", target: "ALL", count: 8 },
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

function SmoothSpiralCanvas({
  className = "",
  showControls = true,
}: {
  className?: string;
  showControls?: boolean;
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

      const scale = Math.min(w, h) / 620;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.font = `600 ${Math.max(9, Math.round(10.5 * Math.max(scale, 0.82)))}px "Geist Mono", ui-monospace, monospace`;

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
    };

    rafId = window.requestAnimationFrame(draw);

    return () => {
      io.disconnect();
      ro.disconnect();
      window.cancelAnimationFrame(rafId);
    };
  }, []);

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

/**
 * 60fps Zero-React-Rerender Scroll Choreography:
 * Stage 1 (0.00 -> 0.35): Hero left fades, right spiral expands to full width, alabaster portal circle opens in center & zooms to 100%.
 * Stage 2 (0.35 -> 0.85): Inside the alabaster page, the dataset counter & dashed receipt rows reveal smoothly row-by-row.
 */
function HeroToDatasetSequence() {
  const trackRef = useRef<HTMLDivElement>(null);
  const heroLeftRef = useRef<HTMLDivElement>(null);
  const spiralWrapRef = useRef<HTMLDivElement>(null);
  const portalMaskRef = useRef<HTMLDivElement>(null);
  const counterRef = useRef<HTMLDivElement>(null);
  const slotRef = useRef<HTMLDivElement>(null);
  const rowRefs = useRef<(HTMLDivElement | null)[]>([]);

  useEffect(() => {
    let rafId = 0;

    const update = () => {
      rafId = 0;
      const track = trackRef.current;
      if (!track) return;

      const rect = track.getBoundingClientRect();
      const total = track.offsetHeight - window.innerHeight;
      if (total <= 0) return;

      const progress = Math.min(Math.max(-rect.top / total, 0), 1);

      // Portal transition: 0.0 -> 0.38
      const portalT = Math.min(progress / 0.38, 1);
      // Smooth easeInOutCubic
      const easePortal =
        portalT < 0.5 ? 4 * portalT * portalT * portalT : 1 - Math.pow(-2 * portalT + 2, 3) / 2;

      if (heroLeftRef.current) {
        const leftOpacity = Math.max(0, 1 - portalT * 2.2);
        heroLeftRef.current.style.opacity = String(leftOpacity);
        heroLeftRef.current.style.transform = `translate3d(${-portalT * 40}px, 0, 0)`;
      }

      if (spiralWrapRef.current) {
        // Expand right half from 50% width to 100% on desktop
        const isLg = window.innerWidth >= 1024;
        if (isLg) {
          const wPct = 50 + easePortal * 50;
          spiralWrapRef.current.style.width = `${wPct}%`;
        } else {
          spiralWrapRef.current.style.width = "100%";
        }
      }

      if (portalMaskRef.current) {
        // Circle radius grows from 0% to 135%
        const radiusPct = easePortal * 135;
        portalMaskRef.current.style.clipPath = `circle(${radiusPct}% at 50% 50%)`;
        portalMaskRef.current.style.pointerEvents = portalT > 0.7 ? "auto" : "none";
      }

      // Receipt reveal: 0.36 -> 0.88
      const receiptT = Math.min(Math.max((progress - 0.36) / 0.52, 0), 1);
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
        if (isLatest) {
          rowEl.style.backgroundColor = "#181817";
          rowEl.style.color = "#EFECE6";
        } else {
          rowEl.style.backgroundColor = "transparent";
          rowEl.style.color = "#181817";
        }
      }
    };

    const onScroll = () => {
      if (!rafId) rafId = window.requestAnimationFrame(update);
    };

    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll, { passive: true });

    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, []);

  // Group LEDGER_ROWS for rendering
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
    <section id="overview" ref={trackRef} className="relative h-[260vh] bg-[#EFECE6]">
      <div className="sticky top-14 h-[calc(100vh-56px)] w-full overflow-hidden">
        {/* Layer 1: Hero Left Editorial */}
        <div
          ref={heroLeftRef}
          className="relative z-10 w-full lg:w-1/2 h-full flex flex-col justify-between px-6 sm:px-12 lg:px-16 py-10 will-change-transform"
        >
          <div />
          <div className="max-w-[480px] space-y-6 my-auto">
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
            <span>Scroll to dive in</span>
          </a>
        </div>

        {/* Layer 2: Right Spiral Canvas (expands from 50% -> 100% on scroll) */}
        <div
          ref={spiralWrapRef}
          className="hidden lg:block absolute top-0 right-0 h-full w-1/2 z-20 will-change-[width]"
        >
          <SmoothSpiralCanvas />
        </div>

        {/* Layer 3: Expanding Alabaster Portal Circle -> Unified Dataset Page */}
        <div
          id="dataset"
          ref={portalMaskRef}
          style={{ clipPath: "circle(0% at 50% 50%)" }}
          className="absolute inset-0 z-30 bg-[#EFECE6] flex items-center will-change-[clip-path]"
        >
          <div className="max-w-[1320px] w-full mx-auto px-6 sm:px-10 grid grid-cols-1 lg:grid-cols-[0.95fr_1.05fr] gap-10 lg:gap-16 items-center">
            {/* Left Dataset Metric */}
            <div className="space-y-7">
              <div className="space-y-3 max-w-[420px]">
                <h2 className="text-2xl sm:text-4xl font-medium tracking-[-0.025em] leading-[1.12] text-[#181817]">
                  Every app&apos;s data, one place to ask.
                </h2>
                <p className="text-xs sm:text-[13.5px] text-[#6F6D68] leading-relaxed">
                  Each app used to keep its own history in its own silo. Monolith unions every app and
                  domain table into one BigQuery dataset — so cross-app reports hit one source of truth.
                </p>
              </div>

              <div className="space-y-3 pt-2">
                <div
                  ref={counterRef}
                  className="text-7xl sm:text-[104px] font-medium tracking-[-0.045em] leading-none text-[#181817] tabular-nums"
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

            {/* Right Smooth Receipt Ledger */}
            <div className="flex flex-col items-stretch">
              <div className="relative border border-dashed border-[#CFCBC0] bg-[#F7F5F0]/90 p-5 sm:p-7 font-mono">
                <span className="absolute -top-[9px] -left-[5px] text-xs text-[#9C9990] select-none">+</span>
                <span className="absolute -top-[9px] -right-[5px] text-xs text-[#9C9990] select-none">+</span>
                <span className="absolute -bottom-[9px] -left-[5px] text-xs text-[#9C9990] select-none">+</span>
                <span className="absolute -bottom-[9px] -right-[5px] text-xs text-[#9C9990] select-none">+</span>

                <div className="flex items-center justify-between text-[10px] font-semibold uppercase tracking-[0.16em] text-[#6F6D68] pb-4 border-b border-dashed border-[#CFCBC0]">
                  <span>SOURCE TABLES</span>
                  <span>→ EVENTS.ALL_EVENTS</span>
                </div>

                <div className="divide-y divide-dashed divide-[#DCD8CE]">
                  {groups.map((g) => (
                    <div key={g.group} className="py-3 space-y-1">
                      <div className="flex items-center justify-between text-[10px] uppercase tracking-[0.14em] text-[#6F6D68]">
                        <span>{g.group}</span>
                        <span>{g.groupMeta}</span>
                      </div>
                      <div className="space-y-1">
                        {g.items.map(({ row, idx }) => (
                          <div
                            key={row.id}
                            ref={(el) => {
                              rowRefs.current[idx] = el;
                            }}
                            className="flex items-center gap-2 px-2 py-1 rounded-[2px] text-[11px] uppercase tracking-wider transition-[opacity,transform] duration-200 will-change-transform"
                          >
                            <span className="shrink-0">{row.label}</span>
                            <span className="flex-1 border-b border-dotted border-current/25" />
                            <span className="shrink-0 tabular-nums">{row.target}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div
                ref={slotRef}
                className="relative h-[2px] bg-[#181817] mx-[-10px] transition-opacity duration-200"
              >
                <span className="absolute right-8 -top-[3px] w-4 h-[5px] bg-[#181817]" />
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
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
      const r = Math.min(w, h) * 0.38;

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
    <div ref={wrapRef} className="relative w-full h-[360px] sm:h-[420px]">
      <canvas ref={canvasRef} className="block w-full h-full" />
    </div>
  );
}

function PixelTransition({ invert = false }: { invert?: boolean }) {
  const heights = [
    18, 32, 14, 40, 24, 12, 46, 28, 20, 36, 16, 44, 22, 14, 34, 48, 26, 18, 38, 24, 16, 32, 22, 42,
    18, 30, 14, 36, 24, 20, 42, 26,
  ];
  return (
    <div className={`relative w-full h-12 flex items-end overflow-hidden ${invert ? "bg-[#141413]" : "bg-[#EFECE6]"}`}>
      <div className="w-full grid grid-cols-16 sm:grid-cols-32 items-end">
        {heights.map((h, i) => (
          <div key={i} className="relative flex flex-col items-center justify-end">
            <div
              className={`w-full ${invert ? "bg-[#EFECE6]" : "bg-[#141413]"}`}
              style={{ height: `${h}px` }}
            />
            {i % 4 === 1 && (
              <div className={`absolute -top-2 w-1.5 h-1.5 opacity-70 ${invert ? "bg-[#EFECE6]" : "bg-[#141413]"}`} />
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

export function LandingPage() {
  const [openCase, setOpenCase] = useState(0);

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

      {/* ─── PAGE 1 -> PORTAL ZOOM -> PAGE 2 DATASET ─── */}
      <HeroToDatasetSequence />

      {/* ─── PIXEL DISSOLVE INTO DARK ARCHITECTURE SECTION (FRAME 6) ─── */}
      <PixelTransition />

      <section id="architecture" className="bg-[#141413] text-[#EFECE6] py-20 sm:py-28">
        <div className="max-w-[1320px] mx-auto px-6 sm:px-10 grid grid-cols-1 lg:grid-cols-2 gap-12 items-center">
          <div className="space-y-10">
            <div className="space-y-3">
              <h2 className="text-3xl sm:text-4xl font-semibold tracking-[-0.025em] leading-[1.12]">
                Every event already structured.
                <br />
                So you can ask across every app.
              </h2>
              <p className="text-xs sm:text-sm text-[#A8A59E] leading-relaxed max-w-[460px]">
                Apps fire-and-forget domain events to <code className="font-mono text-[#EFECE6]">monolith-api</code>.
                Monolith owns the allowlist, schema provisioning, BigQuery views, and scoped reads.
              </p>
            </div>

            <div className="space-y-6 border-t border-[#2A2A27] pt-6 max-w-[460px]">
              <div className="space-y-1.5">
                <div className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#A8A59E]">
                  <span className="text-[#F26522] mr-1.5">001 /</span> Fail-Closed Ingest
                </div>
                <p className="text-xs text-[#8A8780] leading-relaxed">
                  Events outside <code className="font-mono text-[#EFECE6]">apps.json</code> are rejected at
                  the door. Payloads are bounded and sanitized before reaching BigQuery.
                </p>
              </div>

              <div className="space-y-1.5">
                <div className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#A8A59E]">
                  <span className="text-[#F26522] mr-1.5">002 /</span> Agent-Ready Over MCP
                </div>
                <p className="text-xs text-[#8A8780] leading-relaxed">
                  AI agents connect to <code className="font-mono text-[#EFECE6]">/api/mcp</code> with
                  per-identity bearer scoping to query telemetry directly from the IDE.
                </p>
              </div>
            </div>
          </div>

          <AsciiSphereCanvas />
        </div>
      </section>

      <PixelTransition invert />

      {/* ─── USE CASES ACCORDION ─── */}
      <section id="use-cases" className="max-w-[1320px] mx-auto px-6 sm:px-10 py-20">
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
      <section className="relative bg-[#141413] overflow-hidden">
        <div className="relative h-[380px] sm:h-[420px] flex items-center justify-center">
          <SmoothSpiralCanvas showControls={false} />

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
