import { auth } from "@/lib/nextauth";
import {
  canDecryptPayloads,
  fetchRemoteEncryptionMap,
  hasAppScope,
  parseScopes,
  resolveClientForEmail,
} from "@/lib/dashboard-clients";
import { decryptAuditLogResponse } from "@/lib/audit-decrypt";

const MONOLITH_API_URL = (
  process.env.MONOLITH_API_URL ||
  process.env.NEXT_PUBLIC_MONOLITH_API_URL ||
  "https://monolith-postbacks.adithyakrishnan.com"
).replace(/\/$/, "");

const FORWARDED_PARAMS = ["userId", "domain", "eventType", "from", "before", "limit"] as const;

export async function GET(req: Request): Promise<Response> {
  const session = await auth();
  const client = await resolveClientForEmail(session?.user?.email);
  if (!client) return Response.json({ error: "unauthorized" }, { status: 401 });
  if (!client.key) {
    return Response.json({ error: "server_misconfigured", message: "no Monolith key configured" }, { status: 500 });
  }

  const incoming = new URL(req.url);
  const upstream = new URL(`${MONOLITH_API_URL}/api/v1/audit/logs`);
  let isFiltered = false;

  for (const param of FORWARDED_PARAMS) {
    const value = incoming.searchParams.get(param);
    if (value) {
      upstream.searchParams.set(param, value);
      if (param !== "limit") isFiltered = true;
    }
  }

  const scopes = parseScopes(client.scope);
  if (scopes.includes("all")) {
    const requested = incoming.searchParams.get("sourceApp");
    if (requested) {
      upstream.searchParams.set("sourceApp", requested);
      isFiltered = true;
    }
  } else if (scopes.length === 1) {
    upstream.searchParams.set("sourceApp", scopes[0]);
  } else {
    const requested = incoming.searchParams.get("sourceApp");
    if (requested) {
      if (!hasAppScope(client.scope, requested)) {
        return Response.json({ error: "forbidden" }, { status: 403 });
      }
      upstream.searchParams.set("sourceApp", requested);
      isFiltered = true;
    } else if (scopes[0]) {
      upstream.searchParams.set("sourceApp", scopes[0]);
    }
  }

  const forceFresh = incoming.searchParams.get("refresh") === "true";

  let res: Response;
  try {
    // Never store authenticated audit log responses in Next.js's server Data Cache;
    // short-lived browser caching is still controlled via the response Cache-Control header below.
    res = await fetch(upstream, {
      cache: "no-store",
      headers: { Authorization: `Bearer ${client.key}`, "Content-Type": "application/json" },
    });
  } catch {
    return Response.json({ error: "upstream_unreachable", message: "Could not reach monolith-api" }, { status: 502 });
  }

  let body = await res.text();
  if (res.ok && canDecryptPayloads(client)) {
    try {
      const encMap = await fetchRemoteEncryptionMap();
      body = JSON.stringify(
        decryptAuditLogResponse(JSON.parse(body), (appId) => encMap[appId.trim().toLowerCase()] ?? null)
      );
    } catch {
      // Leave upstream body untouched if non-JSON
    }
  }
  const headers = new Headers();
  headers.set("Content-Type", res.headers.get("Content-Type") ?? "application/json");

  if (!isFiltered && !forceFresh && res.ok) {
    headers.set("Cache-Control", "private, max-age=15, stale-while-revalidate=30");
  } else {
    headers.set("Cache-Control", "no-store, no-cache, must-revalidate");
  }

  return new Response(body, {
    status: res.status,
    headers,
  });
}
