import React from "react";

export function MonolithLogo({
  size = 32,
  slabColor = "#EFECE6",
}: {
  size?: number;
  slabColor?: string;
}) {
  return (
    <div
      className="relative flex items-center justify-center shrink-0 group cursor-pointer transition-all duration-300"
      style={{ width: size, height: size }}
    >
      <svg
        width={size}
        height={size}
        viewBox="0 0 64 64"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="transform group-hover:scale-105 transition-transform duration-300"
      >
        {/* Slanted Monolith Slab */}
        <path
          d="M15 11.5C15 9.2 17.2 7.8 19.3 8.5L46.7 17.3C48.1 17.8 49 19.1 49 20.6V52.5C49 54.4 47.4 56 45.5 56H18.5C16.6 56 15 54.4 15 52.5V11.5Z"
          fill={slabColor}
        />
        {/* Signal Orange Datum Bar */}
        <rect x="26.5" y="40.5" width="22.5" height="8" fill="#F26522" />
      </svg>
    </div>
  );
}

export function MonolithLoader({ label = "Loading…" }: { label?: string }) {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center gap-5 bg-[var(--bg-primary)] px-4">
      <div className="relative flex items-center justify-center w-16 h-16 rounded-2xl bg-[#FDFCFA] border border-[#E5E2DA] shadow-[0_8px_30px_rgba(24,24,23,0.06)]">
        <div className="animate-pulse">
          <MonolithLogo size={38} slabColor="#181817" />
        </div>
      </div>
      <div className="flex flex-col items-center gap-2.5">
        <div className="w-28 h-[2px] rounded-full bg-[#DCD8CE] overflow-hidden">
          <div className="w-1/2 h-full rounded-full bg-[#F26522] animate-monolith-sweep" />
        </div>
        <p className="text-[11px] font-mono uppercase tracking-[0.14em] text-[#6F6D68]">
          {label}
        </p>
      </div>
    </div>
  );
}

export function GoogleIcon({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" xmlns="http://www.w3.org/2000/svg">
      <path
        fill="#FFC107"
        d="M43.6 20.5H42V20H24v8h11.3c-1.6 4.7-6.1 8-11.3 8-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.9 1.1 8 3.1l5.7-5.7C34.6 6.1 29.6 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.7-.4-3.5z"
      />
      <path
        fill="#FF3D00"
        d="M6.3 14.7l6.6 4.8C14.6 15.9 18.9 13 24 13c3.1 0 5.9 1.1 8 3.1l5.7-5.7C34.6 6.1 29.6 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"
      />
      <path
        fill="#4CAF50"
        d="M24 44c5.5 0 10.4-1.9 14.3-5.1l-6.6-5.6C29.7 34.9 27 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.6 39.6 16.3 44 24 44z"
      />
      <path
        fill="#1976D2"
        d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.1-4 5.4l6.6 5.6C41.7 35.8 44 30.3 44 24c0-1.3-.1-2.7-.4-3.5z"
      />
    </svg>
  );
}
