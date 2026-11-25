import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { MonolithLogo } from "@/components/MonolithLogo";
import { MonolithDocs } from "@/components/MonolithDocs";

const GITHUB_ISSUE_URL = "https://github.com/fal3n-4ngel/monolith-dashboard/issues/new/choose";

export const metadata: Metadata = {
  title: "Documentation — Monolith",
  description: "MCP integration, app onboarding, postback payload spec, authentication, and BigQuery architecture reference for Monolith.",
};

export default function DocsPage() {
  return (
    <div className="min-h-screen bg-[var(--bg-primary)] text-[var(--text-primary)] font-sans">
      <header className="sticky top-0 z-50 border-b border-[var(--border-subtle)] bg-[var(--bg-primary)]/92 backdrop-blur-md">
        <div className="max-w-[1320px] mx-auto px-6 sm:px-8 h-14 flex items-center justify-between gap-4">
          <Link href="/" className="flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-[4px] bg-[#181817] flex items-center justify-center">
              <MonolithLogo size={16} />
            </div>
            <span className="font-semibold text-sm tracking-tight text-[var(--text-primary)]">Monolith</span>
          </Link>

          <div className="flex items-center gap-5">
            <Link
              href="/"
              className="hidden sm:flex items-center gap-1.5 text-[11px] font-mono font-medium uppercase tracking-[0.12em] text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back to Home</span>
            </Link>
            <a
              href={GITHUB_ISSUE_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-3 py-1.5 rounded-[4px] bg-[#181817] text-[#EFECE6] hover:bg-[#2B2B29] text-[10px] font-mono font-semibold uppercase tracking-wider transition-colors"
            >
              <span>Integration Ticket</span>
              <span className="w-1.5 h-1.5 rounded-full bg-[var(--accent)]" />
            </a>
          </div>
        </div>
      </header>

      <main className="max-w-[1320px] mx-auto px-6 sm:px-8 py-12 sm:py-16">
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

      <footer className="border-t border-[var(--border-subtle)] py-10 px-6 sm:px-8">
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
