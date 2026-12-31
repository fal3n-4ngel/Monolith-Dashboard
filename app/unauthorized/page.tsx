"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useSession, signIn, signOut } from "next-auth/react";
import { MonolithLogo } from "@/components/MonolithLogo";
import { buildAgentIntegrationPrompt } from "@/lib/agent-prompt";
import {
  ArrowRight,
  LogOut,
  FileText,
  ShieldAlert,
  UserCheck,
  Plus,
  KeyRound,
  Copy,
  Check,
  Sparkles,
  AlertTriangle,
} from "lucide-react";

export default function UnauthorizedPage() {
  const { data: session } = useSession();
  const userEmail = session?.user?.email;

  const [appId, setAppId] = useState("");
  const [domain, setDomain] = useState("usage");
  const [eventsCsv, setEventsCsv] = useState("EVENT_CREATED, EVENT_UPDATED");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [provisioned, setProvisioned] = useState<{
    id: string;
    apiKey: string;
    events: Record<string, string[]>;
  } | null>(null);
  const [copiedKey, setCopiedKey] = useState(false);
  const [copiedPrompt, setCopiedPrompt] = useState(false);

  const handleSwitchAccount = async () => {
    try {
      sessionStorage.clear();
    } catch {
      // ignore
    }
    await signOut({ redirect: false });
    signIn("google", { callbackUrl: "/audit", prompt: "select_account" });
  };

  const handleOnboard = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch("/api/apps/onboard", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: appId,
          domain,
          events: eventsCsv,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || `HTTP ${res.status}`);
      setProvisioned({
        id: data.id,
        apiKey: data.apiKey || "",
        events: data.events || {},
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not onboard app");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-[var(--bg-primary)] text-[var(--text-primary)] px-4 py-10 font-sans">
      <div className="max-w-lg w-full rounded-3xl border border-[#E5E2DA] bg-[#FDFCFA] shadow-[0_8px_30px_rgba(24,24,23,0.06)] p-6 sm:p-8 space-y-6">
        {/* Header Logo */}
        <div className="flex items-center justify-between border-b border-[#EFECE6] pb-4">
          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-lg bg-[#181817] flex items-center justify-center">
              <MonolithLogo size={16} />
            </div>
            <span className="font-semibold text-base tracking-tight">Monolith</span>
          </div>
          <span className="inline-flex items-center gap-1.5 text-[10px] font-mono font-semibold uppercase tracking-widest px-2.5 py-1 rounded-full bg-[#F2EFE9] text-[#4A4843]">
            <span className={`w-1.5 h-1.5 rounded-full ${provisioned ? "bg-emerald-500" : "bg-[var(--accent)]"}`} />
            {provisioned ? "Provisioned" : "New Account"}
          </span>
        </div>

        {provisioned ? (
          <div className="space-y-4">
            <div className="space-y-1.5">
              <h1 className="text-lg sm:text-xl font-semibold tracking-[-0.02em] text-[#181817]">
                App &ldquo;{provisioned.id}&rdquo; is ready.
              </h1>
              <p className="text-xs text-[#6F6D68] leading-relaxed">
                Your Google account has been assigned as <strong className="text-[#181817]">Admin</strong> for{" "}
                <code className="font-mono text-[#181817]">{provisioned.id}</code>. Copy your API
                key now — it is shown once.
              </p>
            </div>

            {provisioned.apiKey && (
              <div className="rounded-2xl bg-[#181817] text-[#EFECE6] p-4 space-y-3">
                <div className="flex items-center gap-2 text-xs font-semibold">
                  <KeyRound className="w-4 h-4 text-[var(--accent)]" />
                  <span>MONOLITH_API_KEY ({provisioned.id})</span>
                </div>
                <code className="block px-3 py-2 rounded-xl bg-[#262624] font-mono text-[11px] break-all select-all">
                  {provisioned.apiKey}
                </code>
                <div className="flex flex-col sm:flex-row gap-2">
                  <button
                    type="button"
                    onClick={async () => {
                      await navigator.clipboard.writeText(provisioned.apiKey);
                      setCopiedKey(true);
                      setTimeout(() => setCopiedKey(false), 2000);
                    }}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-full bg-[#EFECE6] text-[#181817] text-xs font-medium cursor-pointer"
                  >
                    {copiedKey ? <Check className="w-3.5 h-3.5 text-emerald-700" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedKey ? "Copied Key" : "Copy API Key"}</span>
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      await navigator.clipboard.writeText(
                        buildAgentIntegrationPrompt({
                          appId: provisioned.id,
                          events: provisioned.events,
                        })
                      );
                      setCopiedPrompt(true);
                      setTimeout(() => setCopiedPrompt(false), 2000);
                    }}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-full bg-[#2B2B29] border border-[#3F3F3C] text-[#EFECE6] hover:bg-[#3A3A37] text-xs font-medium cursor-pointer"
                  >
                    {copiedPrompt ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Sparkles className="w-3.5 h-3.5 text-[var(--accent)]" />}
                    <span>{copiedPrompt ? "Copied Prompt" : "Copy Agent Prompt"}</span>
                  </button>
                </div>
              </div>
            )}

            <div className="flex flex-col sm:flex-row gap-2">
              <Link
                href="/audit"
                className="flex-1 inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full bg-[#181817] text-[#EFECE6] hover:bg-[#2B2B29] text-xs font-medium transition-colors"
              >
                <span>Open Audit Log</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
              <Link
                href="/apps"
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full border border-[#E5E2DA] bg-[#F7F5F0] text-[#181817] hover:bg-[#EFECE6] text-xs font-medium transition-colors"
              >
                <span>Manage App</span>
              </Link>
            </div>
          </div>
        ) : (
          <>
            {/* Warning & Main Message */}
            <div className="space-y-2">
              <div className="flex items-center gap-2 text-[var(--accent)]">
                <ShieldAlert className="w-5 h-5 shrink-0" />
                <h1 className="text-lg sm:text-xl font-semibold tracking-[-0.02em] text-[var(--text-primary)]">
                  Onboard your app or request access.
                </h1>
              </div>

              <p className="text-xs text-[#6F6D68] leading-relaxed">
                {userEmail ? (
                  <>
                    <code className="font-mono font-semibold text-[#181817]">{userEmail}</code>{" "}
                    is signed in with no app scope yet. Register a new app below to get started immediately, or ask an admin to add you to an existing app.
                  </>
                ) : (
                  "Sign in with your Google account to onboard a new app or request viewer access."
                )}
              </p>
            </div>

            {userEmail && (
              <form
                onSubmit={handleOnboard}
                className="rounded-2xl border border-[#E5E2DA] bg-[#F7F5F0] p-4 space-y-3"
              >
                <div className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#6F6D68]">
                  Onboard New App to Your Account
                </div>

                {error && (
                  <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-[11px] text-rose-800">
                    <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                    <span>{error}</span>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <input
                    type="text"
                    required
                    value={appId}
                    onChange={(e) => setAppId(e.target.value)}
                    placeholder="app-id (e.g. billing-api)"
                    className="px-3.5 py-2 rounded-full bg-[#FDFCFA] border border-[#E5E2DA] text-xs font-mono focus:outline-none focus:border-[#181817]"
                  />
                  <input
                    type="text"
                    required
                    value={domain}
                    onChange={(e) => setDomain(e.target.value)}
                    placeholder="domain (e.g. usage)"
                    className="px-3.5 py-2 rounded-full bg-[#FDFCFA] border border-[#E5E2DA] text-xs font-mono focus:outline-none focus:border-[#181817]"
                  />
                </div>
                <input
                  type="text"
                  required
                  value={eventsCsv}
                  onChange={(e) => setEventsCsv(e.target.value)}
                  placeholder="EVENT_CREATED, EVENT_UPDATED"
                  className="w-full px-3.5 py-2 rounded-full bg-[#FDFCFA] border border-[#E5E2DA] text-xs font-mono focus:outline-none focus:border-[#181817]"
                />
                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-full bg-[#181817] text-[#EFECE6] hover:bg-[#2B2B29] text-xs font-medium transition-colors disabled:opacity-50 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{submitting ? "Creating App & Provisioning..." : "Create App & Issue API Key"}</span>
                </button>
              </form>
            )}

            {/* Existing App Guidance */}
            <div className="border-t border-b border-[#EFECE6] py-4 space-y-2.5 text-xs">
              <div className="flex items-start gap-3 p-3.5 rounded-2xl border border-[#E5E2DA] bg-[#F7F5F0]/60">
                <UserCheck className="w-4 h-4 text-[var(--accent)] shrink-0 mt-0.5" />
                <div className="space-y-0.5 min-w-0">
                  <div className="font-semibold text-xs text-[#181817]">
                    Joining an existing app?
                  </div>
                  <div className="text-[11px] text-[#6F6D68] leading-relaxed">
                    Share your Google email with that app&apos;s admin so they can assign you in{" "}
                    <code className="font-mono text-[#181817]">/apps</code> as a{" "}
                    <strong className="text-[#181817]">Normal Viewer</strong> or{" "}
                    <strong className="text-[#181817]">Elevated Viewer</strong>.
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
          </>
        )}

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
