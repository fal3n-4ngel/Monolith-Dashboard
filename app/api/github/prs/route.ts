import { auth } from "@/lib/nextauth";
import { clientForEmail } from "@/lib/dashboard-clients";
import { githubFetch, TRACKED_REPOS } from "@/lib/github";

interface RawPR {
  id: number;
  title: string;
  state: string;
  merged_at: string | null;
  html_url: string;
  user: { login: string } | null;
  updated_at: string;
}

export async function GET(): Promise<Response> {
  const session = await auth();
  if (!clientForEmail(session?.user?.email)) {
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }

  const settled = await Promise.allSettled(
    TRACKED_REPOS.map(async (repo) => {
      const pulls = await githubFetch<RawPR[]>(
        `/repos/${repo}/pulls?state=all&sort=updated&direction=desc&per_page=5`
      );
      return (Array.isArray(pulls) ? pulls : []).map((pr) => ({
        id: String(pr.id),
        repo,
        title: pr.title,
        status: pr.merged_at ? "Merged" : pr.state === "open" ? "Open" : "Closed",
        url: pr.html_url,
        authorLogin: pr.user?.login ?? undefined,
        updatedAt: pr.updated_at,
      }));
    })
  );

  const prs = settled
    .flatMap((r) => (r.status === "fulfilled" ? r.value : []))
    .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())
    .slice(0, 15);

  return Response.json({ success: true, prs });
}
