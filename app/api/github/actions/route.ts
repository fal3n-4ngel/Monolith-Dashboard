import { auth } from "@/lib/nextauth";
import { clientForEmail } from "@/lib/dashboard-clients";
import { githubFetch, TRACKED_REPOS } from "@/lib/github";

interface RawRun {
  id: number;
  name: string | null;
  status: string | null;
  conclusion: string | null;
  head_branch: string | null;
  html_url: string;
  updated_at: string;
}

export async function GET(): Promise<Response> {
  const session = await auth();
  if (!clientForEmail(session?.user?.email)) {
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }

  const settled = await Promise.allSettled(
    TRACKED_REPOS.map(async (repo) => {
      const data = await githubFetch<{ workflow_runs?: RawRun[] }>(
        `/repos/${repo}/actions/runs?per_page=5`
      );
      return (data.workflow_runs ?? []).map((run) => ({
        id: String(run.id),
        repo,
        name: run.name || "Workflow Run",
        status: run.status || "completed",
        conclusion: run.conclusion ?? undefined,
        branch: run.head_branch ?? undefined,
        url: run.html_url,
        updatedAt: run.updated_at,
      }));
    })
  );

  const runs = settled
    .flatMap((r) => (r.status === "fulfilled" ? r.value : []))
    .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())
    .slice(0, 15);

  return Response.json({ success: true, runs });
}
