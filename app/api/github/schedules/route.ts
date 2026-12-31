import { auth } from "@/lib/nextauth";
import { clientForEmail } from "@/lib/dashboard-clients";
import { githubFetch, TRACKED_REPOS } from "@/lib/github";

interface RawWorkflow {
  id: number;
  name: string;
  path: string;
  html_url: string;
  state: string;
}

interface RawRun {
  status: string;
  conclusion: string | null;
  updated_at: string;
  html_url: string;
  event: string;
}

export async function GET(): Promise<Response> {
  const session = await auth();
  if (!clientForEmail(session?.user?.email)) {
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }

  const settled = await Promise.allSettled(
    TRACKED_REPOS.map(async (repo) => {
      const wfRes = await githubFetch<{ workflows?: RawWorkflow[] }>(
        `/repos/${repo}/actions/workflows?per_page=20`
      );
      const active = (wfRes.workflows ?? []).filter((w) => w.state === "active");

      const withRuns = await Promise.all(
        active.map(async (wf) => {
          try {
            const runsRes = await githubFetch<{ workflow_runs?: RawRun[] }>(
              `/repos/${repo}/actions/workflows/${wf.id}/runs?per_page=1`
            );
            const latest = runsRes.workflow_runs?.[0] ?? null;
            return {
              repo,
              workflowId: wf.id,
              workflowName: wf.name,
              path: wf.path,
              htmlUrl: wf.html_url,
              cronExpressions: latest?.event === "schedule" ? ["scheduled"] : [],
              lastRun: latest
                ? {
                    status: latest.status,
                    conclusion: latest.conclusion,
                    ranAt: latest.updated_at,
                    url: latest.html_url,
                  }
                : null,
              nextExpectedRun: null,
              isLate: false,
            };
          } catch {
            return null;
          }
        })
      );

      return withRuns.filter((item): item is NonNullable<typeof item> => item !== null);
    })
  );

  const workflows = settled.flatMap((r) => (r.status === "fulfilled" ? r.value : []));
  return Response.json({ success: true, workflows });
}
