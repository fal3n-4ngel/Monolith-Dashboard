import { auth } from "@/lib/nextauth";
import { clientForEmail } from "@/lib/dashboard-clients";
import { githubFetch } from "@/lib/github";

const TICKETS_REPO = process.env.GITHUB_TICKETS_REPO || "fal3n-4ngel/Monolith";

interface RawIssue {
  id: number;
  number: number;
  title: string;
  body: string | null;
  state: "open" | "closed";
  html_url: string;
  created_at: string;
  pull_request?: unknown;
  user: {
    login: string;
    avatar_url: string;
    type?: string;
  };
  labels: Array<{ name: string; color: string }>;
}

export async function GET(): Promise<Response> {
  const session = await auth();
  if (!clientForEmail(session?.user?.email)) {
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }

  try {
    const issues = await githubFetch<RawIssue[]>(
      `/repos/${TICKETS_REPO}/issues?labels=app-integration&state=all&per_page=50`
    );

    const realIssues = (Array.isArray(issues) ? issues : []).filter((issue) => {
      const isPr = "pull_request" in issue;
      const isBot = issue.user?.login?.includes("[bot]") || issue.user?.type === "Bot";
      const titleLower = issue.title.toLowerCase();
      const isDependabotPr =
        titleLower.startsWith("chore(deps") ||
        titleLower.includes("bump ") ||
        titleLower.includes("dependabot");
      return !isPr && !isBot && !isDependabotPr;
    });

    return Response.json({ issues: realIssues });
  } catch (err) {
    return Response.json(
      { error: "github_error", message: err instanceof Error ? err.message : "Failed to load tickets" },
      { status: 502 }
    );
  }
}
