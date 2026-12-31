"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSession, signIn, signOut } from "next-auth/react";
import { Activity, BookOpen, FileSpreadsheet, GitFork, Layers, LogIn, LogOut } from "lucide-react";
import { MonolithLogo } from "@/components/MonolithLogo";

const TABS = [
  { href: "/audit", label: "Audit", desktopLabel: "Audit Log", icon: Activity, minRole: "viewer" },
  { href: "/reports", label: "Reports", desktopLabel: "Reports", icon: FileSpreadsheet, minRole: "elevated_viewer" },
  { href: "/apps", label: "Apps", desktopLabel: "Manage Apps", icon: Layers, minRole: "viewer" },
  { href: "/docs", label: "Docs", desktopLabel: "Docs", icon: BookOpen, minRole: "public" },
  { href: "/github", label: "GitHub", desktopLabel: "Tickets & GitHub", icon: GitFork, minRole: "viewer" },
] as const;

function useRolePerms(): { isAdmin: boolean; canRunReports: boolean } {
  const { status } = useSession();
  const [perms, setPerms] = useState({ isAdmin: false, canRunReports: false });

  useEffect(() => {
    if (status !== "authenticated") {
      setPerms({ isAdmin: false, canRunReports: false });
      return;
    }
    let cancelled = false;
    fetch("/api/me")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!cancelled && d) {
          setPerms({
            isAdmin: Boolean(d.isAdmin),
            canRunReports: d.role === "admin" || d.role === "elevated_viewer",
          });
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [status]);

  return perms;
}

function canSeeTab(
  minRole: "viewer" | "elevated_viewer" | "admin" | "public",
  perms: { isAdmin: boolean; canRunReports: boolean }
): boolean {
  if (minRole === "admin") return perms.isAdmin;
  if (minRole === "elevated_viewer") return perms.canRunReports;
  return true;
}

export function WorkspaceHeader({ actions }: { actions?: React.ReactNode }) {
  const pathname = usePathname();
  const { data: session, status } = useSession();
  const perms = useRolePerms();
  const visibleTabs = TABS.filter((t) => canSeeTab(t.minRole, perms));

  const handleSignOut = () => {
    try {
      sessionStorage.clear();
    } catch {
      // ignore
    }
    signOut({ callbackUrl: "/" });
  };

  const handleSignIn = () => {
    signIn("google", {
      callbackUrl: pathname && pathname !== "/" ? pathname : "/audit",
      prompt: "select_account",
    });
  };

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-[#E5E2DA] bg-[var(--bg-primary)]/90 backdrop-blur-xl">
        <div className="max-w-[1750px] mx-auto px-4 sm:px-6 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-4 shrink-0">
            <Link href="/audit" className="flex items-center gap-2.5">
              <div className="w-7 h-7 rounded-lg bg-[#181817] flex items-center justify-center shadow-xs">
                <MonolithLogo size={16} />
              </div>
              <span className="font-semibold text-[15px] tracking-tight text-[var(--text-primary)]">
                Monolith
              </span>
            </Link>

            <nav className="hidden sm:flex items-center rounded-full bg-[#E6E2D9] p-1 gap-0.5">
              {visibleTabs.map((tab) => {
                const active = pathname === tab.href;
                return (
                  <Link
                    key={tab.href}
                    href={tab.href}
                    className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-medium transition-all ${
                      active
                        ? "bg-[#181817] text-[#EFECE6] shadow-xs"
                        : "text-[#6F6D68] hover:text-[#181817]"
                    }`}
                  >
                    <span>{tab.desktopLabel}</span>
                    {active && <span className="w-1.5 h-1.5 rounded-full bg-[var(--accent)]" />}
                  </Link>
                );
              })}
            </nav>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {actions}
            {session?.user ? (
              <button
                onClick={handleSignOut}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium text-[#6F6D68] hover:text-red-700 hover:bg-red-50 bg-[#FDFCFA] border border-[#E5E2DA] shadow-xs transition-colors cursor-pointer"
                title="Log out"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Log out</span>
              </button>
            ) : (
              status !== "loading" && (
                <button
                  onClick={handleSignIn}
                  className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-medium bg-[#181817] text-[#EFECE6] hover:bg-[#2B2B29] shadow-xs transition-colors cursor-pointer"
                  title="Sign in"
                >
                  <LogIn className="w-3.5 h-3.5" />
                  <span>Sign in</span>
                </button>
              )
            )}
          </div>
        </div>
      </header>

      {/* Mobile Floating Pill Navigation Dock */}
      <MobileDock />
    </>
  );
}

export function MobileDock() {
  const pathname = usePathname();
  const perms = useRolePerms();
  const visibleTabs = TABS.filter((t) => canSeeTab(t.minRole, perms));
  return (
    <nav
      aria-label="Mobile workspace navigation"
      className="sm:hidden fixed bottom-4 inset-x-4 z-40 flex justify-center pointer-events-none"
    >
      <div className="pointer-events-auto flex items-center gap-1 p-1.5 rounded-full bg-[#FDFCFA]/95 backdrop-blur-xl border border-[#E5E2DA] shadow-[0_10px_30px_rgba(24,24,23,0.14)]">
        {visibleTabs.map(({ href, label, icon: Icon }) => {
          const active = pathname === href;
          return (
            <Link
              key={href}
              href={href}
              className={`inline-flex items-center gap-1.5 rounded-full text-xs font-medium transition-all ${
                active
                  ? "bg-[#181817] text-[#EFECE6] px-4 py-2 shadow-xs"
                  : "text-[#6F6D68] hover:text-[#181817] px-3 py-2"
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              {active && <span>{label}</span>}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
