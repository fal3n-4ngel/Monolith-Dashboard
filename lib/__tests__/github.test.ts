import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getRecentRepos, githubAuthHeaders } from "@/lib/github";
import { discoverScheduledWorkflows } from "@/lib/github-cron";

describe("github helpers", () => {
  const savedEnv = { ...process.env };

  beforeEach(() => {
    delete process.env.GITHUB_TOKEN;
  });

  afterEach(() => {
    process.env = { ...savedEnv };
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it("builds auth headers with or without GITHUB_TOKEN", () => {
    expect(githubAuthHeaders()).toEqual({
      "User-Agent": "Monolith-Dashboard-App",
      Accept: "application/vnd.github.v3+json",
    });

    process.env.GITHUB_TOKEN = "ghp_test123";
    expect(githubAuthHeaders().Authorization).toBe("Bearer ghp_test123");
  });

  it("fetches recent repos and handles errors gracefully", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(new Response(JSON.stringify([{ full_name: "user/repo" }]), { status: 200 }))
    );
    expect(await getRecentRepos(3)).toEqual([{ full_name: "user/repo" }]);

    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("network")));
    expect(await getRecentRepos(3)).toEqual([]);
  });

  it("discovers scheduled workflows, parses YAML schedules, and flags late runs", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-06-15T12:00:00Z"));

    const yamlContent = Buffer.from(
      `name: Keep Alive\non:\n  schedule:\n    - cron: "0 * * * *"\n`,
      "utf-8"
    ).toString("base64");

    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input);
        if (url.includes("/user/repos") || url.includes("/users/")) {
          return new Response(JSON.stringify([{ full_name: "fal3n-4ngel/Monolith" }]), { status: 200 });
        }
        if (url.includes("/actions/workflows?per_page=100")) {
          return new Response(
            JSON.stringify({
              workflows: [
                {
                  id: 101,
                  name: "Keep Alive",
                  path: ".github/workflows/keep-alive.yml",
                  state: "active",
                  html_url: "https://github.com/fal3n-4ngel/Monolith/actions/workflows/keep-alive.yml",
                },
              ],
            }),
            { status: 200 }
          );
        }
        if (url.includes("/contents/.github/workflows/keep-alive.yml")) {
          return new Response(JSON.stringify({ content: yamlContent }), { status: 200 });
        }
        if (url.includes("/runs?per_page=1")) {
          return new Response(
            JSON.stringify({
              workflow_runs: [
                {
                  status: "completed",
                  conclusion: "success",
                  run_started_at: "2026-06-15T09:00:00Z", // >15m older than 12:00 expected run -> late
                  html_url: "https://github.com/fal3n-4ngel/Monolith/actions/runs/1",
                },
              ],
            }),
            { status: 200 }
          );
        }
        return new Response("Not Found", { status: 404 });
      })
    );

    const workflows = await discoverScheduledWorkflows(1);
    expect(workflows).toHaveLength(1);
    expect(workflows[0]).toMatchObject({
      repo: "fal3n-4ngel/Monolith",
      workflowId: 101,
      workflowName: "Keep Alive",
      cronExpressions: ["0 * * * *"],
      isLate: true,
    });
    expect(workflows[0].nextExpectedRun).toBeTruthy();
  });
});
