"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSession, signOut } from "next-auth/react";
import { LogOut } from "lucide-react";
import { MonolithLogo } from "@/components/MonolithLogo";

const TABS = [
  { href: "/audit", label: "Audit Log" },
  { href: "/reports", label: "Reports" },
];

export function WorkspaceHeader({ actions }: { actions?: React.ReactNode }) {
  const pathname = usePathname();
  const { data: session } = useSession();

  const handleSignOut = () => {
    try {
      sessionStorage.clear();
    } catch {
      // ignore
    }
    signOut({ callbackUrl: "/" });
  };

  return (
    <header className="sticky top-0 z-40 border-b border-[var(--border-subtle)] bg-[var(--bg-primary)]/95 backdrop-blur-md">
      <div className="max-w-[1700px] mx-auto px-3 sm:px-6 py-2.5 flex items-center justify-between gap-2 sm:gap-4">
        <div className="flex items-center gap-2 sm:gap-4 shrink-0">
          <Link href="/audit" className="flex items-center gap-2">
            <div className="w-6 h-6 rounded-[4px] bg-[#181817] flex items-center justify-center">
              <MonolithLogo size={14} />
            </div>
            <span className="font-semibold text-sm sm:text-base tracking-tight text-[var(--text-primary)]">
              Monolith
            </span>
          </Link>
          <nav className="flex items-center rounded-[6px] bg-[#181817] p-0.5 gap-0.5">
            {TABS.map((tab) => {
              const active = pathname === tab.href;
              return (
                <Link
                  key={tab.href}
                  href={tab.href}
                  className={`inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1 rounded-[4px] text-[10px] sm:text-[11px] font-mono font-semibold uppercase tracking-wider transition-colors ${
                    active
                      ? "bg-[#EFECE6] text-[#181817]"
                      : "text-[#A8A59E] hover:text-[#EFECE6]"
                  }`}
                >
                  <span>{tab.label}</span>
                  {active && <span className="w-1.5 h-1.5 rounded-full bg-[var(--accent)]" />}
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
          {actions}
          {session?.user && (
            <button
              onClick={handleSignOut}
              className="flex items-center gap-1 sm:gap-1.5 px-2.5 py-1.5 rounded-[4px] text-xs font-mono font-semibold text-[var(--text-secondary)] hover:text-red-700 hover:bg-red-50 bg-[var(--bg-surface)]/70 border border-[var(--border-subtle)] transition-colors cursor-pointer"
              title="Log out"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden md:inline">Log out</span>
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
