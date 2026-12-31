import { after } from "next/server";
import { auth } from "@/lib/nextauth";
import { canDecryptPayloads, parseScopes, resolveClientForEmail } from "@/lib/dashboard-clients";
import { postback } from "@/lib/postback";

const MONOLITH_API_URL = (
  process.env.MONOLITH_API_URL ||
  process.env.NEXT_PUBLIC_MONOLITH_API_URL ||
  "https://monolith-postbacks.adithyakrishnan.com"
).replace(/\/$/, "");

export async function POST(
  req: Request,
  ctx: { params: Promise<{ id: string }> }
): Promise<Response> {
  const { id } = await ctx.params;
  const session = await auth();
  const email = session?.user?.email ?? "";
  const client = await resolveClientForEmail(email);
  if (!client) return Response.json({ error: "unauthorized" }, { status: 401 });
  if (!canDecryptPayloads(client)) {
    return Response.json(
      { error: "forbidden", message: "Elevated Viewer or Admin role required to run reports" },
      { status: 403 }
    );
  }
  if (!client.key) {
    return Response.json({ error: "server_misconfigured", message: "no Monolith key configured" }, { status: 500 });
  }

  // Enforce per-app report allowlist when user is scoped to specific app(s)
  const scopes = parseScopes(client.scope);
  if (!scopes.includes("all")) {
    try {
      const catRes = await fetch(`${MONOLITH_API_URL}/api/v1/reports`, {
        headers: { Authorization: `Bearer ${client.key}` },
        cache: "no-store",
      });
      if (catRes.ok) {
        const cat = (await catRes.json()) as {
          reports?: Array<{ id: string; needsCallerApp?: boolean; tags?: string[] }>;
        };
        const target = (cat.reports ?? []).find((r) => r.id === id);
        const allowed =
          target &&
          target.needsCallerApp &&
          (!target.tags?.length || target.tags.some((t) => scopes.includes(t.toLowerCase())));
        if (!allowed) {
          return Response.json(
            { error: "forbidden", message: `Report '${id}' is not permitted for scope '${client.scope}'` },
            { status: 403 }
          );
        }
      }
    } catch {
      return Response.json({ error: "upstream_unreachable" }, { status: 502 });
    }
  }

  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
    if (!body || typeof body !== "object") body = {};
  } catch {
    body = {};
  }
  // A scoped client's report is pinned to its own app; the value the browser sent is ignored.
  if (client.scope !== "all") {
    body = { ...body, callerApp: client.scope };
  }

  let res: Response;
  try {
    res = await fetch(`${MONOLITH_API_URL}/api/v1/reports/${encodeURIComponent(id)}/run`, {
      method: "POST",
      headers: { Authorization: `Bearer ${client.key}`, "Content-Type": "application/json" },
      body: JSON.stringify(body),
      cache: "no-store",
    });
  } catch {
    return Response.json({ error: "upstream_unreachable", message: "Could not reach monolith-api" }, { status: 502 });
  }

  const text = await res.text();
  const headers = new Headers();
  for (const h of ["Content-Type", "Content-Disposition", "X-Report-Truncated"]) {
    const v = res.headers.get(h);
    if (v) headers.set(h, v);
  }

  if (res.ok && email) {
    const rows = text ? text.trimEnd().split("\n").length - 1 : 0;
    after(() =>
      postback({
        eventType: "REPORT_RUN",
        email,
        entityId: id,
        itemCount: Math.max(rows, 1),
        payload: { report: id, rows, scope: client.scope, truncated: res.headers.get("X-Report-Truncated") === "true" },
      })
    );
  }

  return new Response(text, { status: res.status, headers });
}
