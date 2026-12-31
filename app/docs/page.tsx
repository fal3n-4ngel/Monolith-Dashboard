import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { MonolithLogo } from "@/components/MonolithLogo";
import { MonolithDocs } from "@/components/MonolithDocs";
import { WorkspaceHeader } from "@/components/WorkspaceHeader";

const GITHUB_ISSUE_URL = "https://github.com/fal3n-4ngel/monolith-dashboard/issues/new/choose";

export const metadata: Metadata = {
  title: "Documentation — Monolith",
  description: "MCP integration, app onboarding, postback payload spec, authentication, and BigQuery architecture reference for Monolith.",
};

export default function DocsPage() {
  return (
    <div className="min-h-screen bg-[var(--bg-primary)] text-[var(--text-primary)] font-sans">
      <WorkspaceHeader
        actions={
          <Link
            href="/apps"
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#181817] text-[#EFECE6] hover:bg-[#2B2B29] text-xs font-medium transition-colors"
          >
            <span>Manage Apps</span>
            <span className="w-1.5 h-1.5 rounded-full bg-[var(--accent)]" />
          </Link>
        }
      />

      <main className="max-w-[1750px] mx-auto px-4 sm:px-8 py-10 sm:py-14">
        <div className="space-y-3 mb-12 border-b border-dashed border-[var(--border-dashed)] pb-10">
          <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-[3px] bg-[var(--bg-surface)] text-[10px] font-mono font-semibold uppercase tracking-[0.14em] text-[var(--text-primary)]">
            <span className="w-1.5 h-1.5 rounded-full bg-[var(--accent)]" />
            <span>Documentation</span>
          </div>
          <h1 className="text-4xl sm:text-5xl font-semibold leading-[1.06] tracking-[-0.03em] text-[var(--text-primary)]">
            Full specification &amp; API reference.
          </h1>
          <p className="text-sm text-[var(--text-secondary)] max-w-[640px] leading-relaxed">
            MCP integration, adding a new application, postback payload contracts, authentication, and the
            BigQuery schema every registered app streams into.
          </p>
        </div>

        <MonolithDocs />
      </main>

      <footer className="border-t border-[var(--border-subtle)] pt-10 pb-24 sm:pb-10 px-6 sm:px-8">
        <div className="max-w-[1320px] mx-auto flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
          <div className="flex items-center gap-2.5">
            <div className="w-6 h-6 rounded-[4px] bg-[#181817] flex items-center justify-center">
              <MonolithLogo size={14} />
            </div>
            <span className="font-mono text-xs font-bold uppercase tracking-widest">Monolith</span>
          </div>
          <div className="flex flex-wrap items-center gap-6 text-[11px] font-mono font-medium uppercase tracking-[0.12em] text-[var(--text-secondary)]">
            <Link href="/" className="hover:text-[var(--text-primary)] transition-colors">Home</Link>
            <Link href="/terms" className="hover:text-[var(--text-primary)] transition-colors">Terms</Link>
            <Link href="/privacy" className="hover:text-[var(--text-primary)] transition-colors">Privacy</Link>
            <a
              href={GITHUB_ISSUE_URL}
              target="_blank"
              rel="noreferrer"
              className="flex items-center gap-1.5 text-[var(--text-primary)] hover:text-[var(--accent)] transition-colors"
            >
              Report an Issue <ArrowRight className="w-3 h-3" />
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
