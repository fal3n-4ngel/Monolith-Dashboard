"use client";

import React, { useEffect, useState } from "react";
import { useSession, signIn } from "next-auth/react";
import { usePathname, useRouter } from "next/navigation";
import { LogIn } from "lucide-react";
import { MonolithLogo } from "@/components/MonolithLogo";

export function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { data: session, status } = useSession();
  const pathname = usePathname();
  const router = useRouter();
  const [accessChecked, setAccessChecked] = useState(false);

  useEffect(() => {
    if (status !== "authenticated") return;
    let cancelled = false;
    fetch("/api/apps/onboard", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (cancelled) return;
        if (data && data.authenticated && !data.provisioned) {
          router.replace("/unauthorized");
          return;
        }
        setAccessChecked(true);
      })
      .catch(() => {
        if (!cancelled) setAccessChecked(true);
      });
    return () => {
      cancelled = true;
    };
  }, [status, router]);

  if (status === "loading" || (status === "authenticated" && !accessChecked)) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-[var(--bg-primary)]">
        <MonolithLogo size={48} />
        <p className="mt-4 text-xs font-mono text-[var(--text-secondary)] animate-pulse">Authenticating workspace…</p>
      </div>
    );
  }

  if (status === "unauthenticated" || !session) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-[var(--bg-primary)] px-4">
        <div className="max-w-sm w-full rounded-[6px] border border-dashed border-[var(--border-dashed)] bg-[var(--bg-card)] p-7 text-center space-y-6">
          <div className="w-11 h-11 rounded-[6px] bg-[#181817] mx-auto flex items-center justify-center">
            <MonolithLogo size={24} />
          </div>
          <div className="space-y-2">
            <div className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-[3px] bg-[var(--bg-surface)] text-[10px] font-mono font-semibold uppercase tracking-[0.14em] text-[var(--text-secondary)]">
              <span className="w-1.5 h-1.5 rounded-full bg-[var(--accent)]" />
              <span>Protected Workspace</span>
            </div>
            <h1 className="text-2xl font-semibold tracking-[-0.025em] text-[var(--text-primary)]">
              Sign in to Monolith.
            </h1>
            <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
              Sign in with your Google account to access your provisioned apps, or onboard a new
              app to your account.
            </p>
          </div>
          <button
            onClick={() => signIn("google", { callbackUrl: pathname || "/audit" }, { prompt: "select_account" })}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-[4px] bg-[#181817] text-[#EFECE6] hover:bg-[#2B2B29] text-xs font-mono font-semibold uppercase tracking-wider transition-colors cursor-pointer"
          >
            <LogIn className="w-3.5 h-3.5" />
            <span>Sign in with Google</span>
            <span className="w-1.5 h-1.5 rounded-full bg-[var(--accent)]" />
          </button>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
