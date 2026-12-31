export const GITHUB_OWNER = process.env.GITHUB_OWNER || "fal3n-4ngel";

export const TRACKED_REPOS = (
  process.env.GITHUB_REPOS ||
  "fal3n-4ngel/monolith-dashboard,fal3n-4ngel/Monolith-API,fal3n-4ngel/Continuum-Home"
)
  .split(",")
  .map((r) => r.trim())
  .filter(Boolean);

// Shared by app/api/github/{actions,prs,repos,schedules}/route.ts and
// lib/mcp/tools/github.ts. GITHUB_TOKEN is optional — unauthenticated
// requests still work against public data with a lower rate limit.
export function githubAuthHeaders(): Record<string, string> {
  const token = process.env.GITHUB_TOKEN;
  const headers: Record<string, string> = {
    "User-Agent": "Monolith-Dashboard-App",
    Accept: "application/vnd.github.v3+json",
  };
  if (token) headers.Authorization = `Bearer ${token}`;
  return headers;
}

export async function getRecentRepos(count: number): Promise<{ full_name: string }[]> {
  try {
    const endpoint = process.env.GITHUB_TOKEN
      ? `https://api.github.com/user/repos?sort=updated&per_page=${count}`
      : `https://api.github.com/users/${encodeURIComponent(GITHUB_OWNER)}/repos?sort=updated&per_page=${count}`;
    const res = await fetch(endpoint, {
      headers: githubAuthHeaders(),
      cache: "no-store",
    });
    if (!res.ok) return [];
    const data = await res.json();
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
}

export async function githubFetch<T>(path: string): Promise<T> {
  const res = await fetch(`https://api.github.com${path}`, {
    headers: githubAuthHeaders(),
    next: { revalidate: 300 },
  });

  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new Error(`GitHub API ${res.status}: ${body.slice(0, 180) || res.statusText}`);
  }

  return res.json() as Promise<T>;
}
