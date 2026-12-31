"use client";

import React from "react";
import { NavigationHeader } from "@/components/NavigationHeader";
import { WorkspaceHeader } from "@/components/WorkspaceHeader";
import { ProtectedRoute } from "@/components/ProtectedRoute";
import { GithubActivityWidget } from "@/components/GithubActivityWidget";
import { GithubReposWidget } from "@/components/GithubReposWidget";
import { ScheduledWorkflowsWidget } from "@/components/ScheduledWorkflowsWidget";
import { AppIntegrationTicketsWidget } from "@/components/AppIntegrationTicketsWidget";

export default function GithubPage() {
  return (
    <ProtectedRoute>
      <div className="min-h-screen flex flex-col font-sans bg-[var(--bg-primary)] text-[var(--text-primary)]">
        <WorkspaceHeader />

        <main className="flex-1 max-w-[1750px] w-full mx-auto px-3.5 sm:px-6 lg:px-8 pt-4 sm:pt-6 pb-24 sm:pb-10 space-y-6">
          <div>
            <h1 className="text-xl font-bold tracking-tight text-[var(--text-primary)]">GitHub &amp; System Telemetry</h1>
            <p className="text-xs text-[var(--text-secondary)] mt-0.5">
              Real-time GitHub activity streams, app integration tickets, repository status, CI/CD action builds, and Cloud Run health monitoring.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-7 space-y-6">
              <AppIntegrationTicketsWidget />
              <GithubActivityWidget />
              <ScheduledWorkflowsWidget />
            </div>
            <div className="lg:col-span-5 space-y-6">
              <GithubReposWidget />
            </div>
          </div>
        </main>
      </div>
    </ProtectedRoute>
  );
}
