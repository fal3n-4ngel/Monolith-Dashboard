"use client";

import React from "react";
import Link from "next/link";
import { useSession, signIn, signOut } from "next-auth/react";
import { MonolithLogo } from "@/components/MonolithLogo";
import { ArrowRight, LogOut, FileText, ShieldAlert, UserCheck, Layers } from "lucide-react";

export default function UnauthorizedPage() {
  const { data: session } = useSession();
  const userEmail = session?.user?.email;

  const handleSwitchAccount = async () => {
    try {
      sessionStorage.clear();
    } catch {
      // ignore
    }
    await signOut({ redirect: false });
    signIn("google", { callbackUrl: "/audit", prompt: "select_account" });
  };

  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-[var(--bg-primary)] text-[var(--text-primary)] px-4 py-12 font-sans">
      <div className="max-w-md w-full rounded-3xl border border-[#E5E2DA] bg-[#FDFCFA] shadow-[0_8px_30px_rgba(24,24,23,0.06)] p-6 sm:p-8 space-y-6">
        {/* Header Logo */}
        <div className="flex items-center justify-between border-b border-[#EFECE6] pb-4">
          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-lg bg-[#181817] flex items-center justify-center">
              <MonolithLogo size={16} />
            </div>
            <span className="font-semibold text-base tracking-tight">Monolith</span>
          </div>
          <span className="inline-flex items-center gap-1.5 text-[10px] font-mono font-semibold uppercase tracking-widest px-2.5 py-1 rounded-full bg-[#F2EFE9] text-[#4A4843]">
            <span className="w-1.5 h-1.5 rounded-full bg-[var(--accent)]" />
            Unregistered
          </span>
        </div>

        {/* Warning & Main Message */}
        <div className="space-y-2.5">
          <div className="flex items-center gap-2 text-[var(--accent)]">
            <ShieldAlert className="w-5 h-5 shrink-0" />
            <h1 className="text-lg sm:text-xl font-semibold tracking-[-0.02em] text-[var(--text-primary)]">
              Access not provisioned yet.
            </h1>
          </div>

          <p className="text-xs text-[#6F6D68] leading-relaxed">
            {userEmail ? (
              <>
                The Google account{" "}
                <code className="font-mono font-semibold text-[#181817]">{userEmail}</code>{" "}
                is not assigned to any app scope in Monolith yet.
              </>
            ) : (
              "Your Google account is not assigned to any app scope in Monolith yet."
            )}
          </p>
        </div>

        {/* Action Guidance List */}
        <div className="border-t border-b border-[#EFECE6] py-4 space-y-3 text-xs">
          <div className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#8C8982]">
            How to get access
          </div>

          <div className="flex items-start gap-3 p-3.5 rounded-2xl border border-[#E5E2DA] bg-[#F7F5F0]">
            <UserCheck className="w-4 h-4 text-[var(--accent)] shrink-0 mt-0.5" />
            <div className="space-y-1 min-w-0">
              <div className="font-semibold text-xs text-[#181817]">
                1. Ask an Admin to add you as a Viewer
              </div>
              <div className="text-[11px] text-[#6F6D68] leading-relaxed">
                Share your Google email with a Monolith admin so they can assign you to your app in{" "}
                <code className="font-mono text-[#181817]">/apps</code> as a{" "}
                <strong className="text-[#181817]">Normal Viewer</strong> or{" "}
                <strong className="text-[#181817]">Elevated Viewer</strong>.
              </div>
            </div>
          </div>

          <div className="flex items-start gap-3 p-3.5 rounded-2xl border border-[#E5E2DA] bg-[#F7F5F0]">
            <Layers className="w-4 h-4 text-[#4A4843] shrink-0 mt-0.5" />
            <div className="space-y-1 min-w-0">
              <div className="font-semibold text-xs text-[#181817]">
                2. Onboarding a new app?
              </div>
              <div className="text-[11px] text-[#6F6D68] leading-relaxed">
                Admins register new <code className="font-mono text-[#181817]">sourceApp</code> IDs,
                issue <code className="font-mono text-[#181817]">mono_k1_...</code> API keys, and
                manage roles directly in <code className="font-mono text-[#181817]">/apps</code>.
              </div>
            </div>
          </div>

          <Link
            href="/docs"
            className="flex items-center justify-between gap-3 p-3.5 rounded-2xl border border-[#E5E2DA] hover:bg-[#F7F5F0] transition-colors group"
          >
            <div className="flex items-center gap-3 min-w-0">
              <FileText className="w-4 h-4 text-[#6F6D68] group-hover:text-[#181817] shrink-0" />
              <div className="min-w-0">
                <div className="font-semibold text-xs text-[#181817]">Read Integration Specs</div>
                <div className="text-[11px] text-[#6F6D68]">
                  Postback contracts, MCP setup, and role permissions.
                </div>
              </div>
            </div>
            <ArrowRight className="w-3.5 h-3.5 text-[#8C8982] group-hover:translate-x-0.5 transition-transform shrink-0" />
          </Link>
        </div>

        {/* Footer Actions */}
        <div className="flex items-center justify-between pt-1">
          <button
            onClick={handleSwitchAccount}
            className="flex items-center gap-1.5 px-4 py-2 rounded-full border border-[#E5E2DA] bg-[#F7F5F0] text-xs font-medium text-[#181817] hover:bg-[#EFECE6] transition-colors cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Switch Account</span>
          </button>

          <Link
            href="/"
            className="text-xs font-medium text-[#6F6D68] hover:text-[#181817] underline underline-offset-2"
          >
            Back to Home
          </Link>
        </div>
      </div>
    </div>
  );
}
