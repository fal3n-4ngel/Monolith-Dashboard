import { auth } from "@/lib/nextauth";
import { clientForEmail } from "@/lib/dashboard-clients";
import { GITHUB_OWNER, githubFetch } from "@/lib/github";

interface RawRepo {
  name: string;
  full_name: string;
  description: string | null;
  html_url: string;
  language: string | null;
  stargazers_count: number;
  updated_at: string;
}

export async function GET(): Promise<Response> {
  const session = await auth();
  if (!clientForEmail(session?.user?.email)) {
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }

  try {
    const raw = await githubFetch<RawRepo[]>(
      `/users/${encodeURIComponent(GITHUB_OWNER)}/repos?sort=updated&per_page=10`
    );

    const repos = (Array.isArray(raw) ? raw : []).map((r) => ({
      name: r.name,
      fullName: r.full_name,
      description: r.description ?? undefined,
      url: r.html_url,
      language: r.language ?? undefined,
      stars: r.stargazers_count ?? 0,
      updatedAt: r.updated_at,
    }));

    return Response.json({ repos });
  } catch (err) {
    return Response.json(
      { error: "github_error", message: err instanceof Error ? err.message : "Failed to fetch repos" },
      { status: 502 }
    );
  }
}
