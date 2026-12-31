import { auth } from "@/lib/nextauth";
import { canDecryptPayloads, parseScopes, resolveClientForEmail } from "@/lib/dashboard-clients";

const MONOLITH_API_URL = (
  process.env.MONOLITH_API_URL ||
  process.env.NEXT_PUBLIC_MONOLITH_API_URL ||
  "https://monolith-postbacks.adithyakrishnan.com"
).replace(/\/$/, "");

export async function GET(): Promise<Response> {
  const session = await auth();
  const client = await resolveClientForEmail(session?.user?.email);
  if (!client) return Response.json({ error: "unauthorized" }, { status: 401 });
  if (!canDecryptPayloads(client)) {
    return Response.json(
      { error: "forbidden", message: "Elevated Viewer or Admin role required to access reports" },
      { status: 403 }
    );
  }
  if (!client.key) {
    return Response.json({ error: "server_misconfigured", message: "no Monolith key configured" }, { status: 500 });
  }

  let res: Response;
  try {
    res = await fetch(`${MONOLITH_API_URL}/api/v1/reports`, {
      headers: { Authorization: `Bearer ${client.key}` },
      cache: "no-store",
    });
  } catch {
    return Response.json({ error: "upstream_unreachable", message: "Could not reach monolith-api" }, { status: 502 });
  }

  const text = await res.text();
  if (!res.ok) {
    return new Response(text, {
      status: res.status,
      headers: { "Content-Type": res.headers.get("Content-Type") ?? "application/json" },
    });
  }

  let data: { reports?: Array<{ id: string; needsCallerApp?: boolean; tags?: string[] }>; apps?: string[] } = {};
  try {
    data = text ? (JSON.parse(text) as typeof data) : {};
  } catch {
    data = {};
  }

  const scopes = parseScopes(client.scope);
  if (!scopes.includes("all")) {
    const allowedReports = (data.reports ?? []).filter(
      (r) => r.needsCallerApp && (!r.tags?.length || r.tags.some((t) => scopes.includes(t.toLowerCase())))
    );
    return Response.json({
      ...data,
      reports: allowedReports,
      apps: scopes,
      scope: client.scope,
    });
  }

  // Pass the caller's scope so the page knows whether to ask for `callerApp`.
  return Response.json({ ...data, scope: client.scope });
}
