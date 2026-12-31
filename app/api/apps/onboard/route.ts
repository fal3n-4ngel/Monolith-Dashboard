import { auth } from "@/lib/nextauth";
import {
  invalidateClientCache,
  ownerKey,
  parseScopes,
  resolveClientForEmail,
} from "@/lib/dashboard-clients";
import { postback } from "@/lib/postback";

const MONOLITH_API_URL = (
  process.env.MONOLITH_API_URL ||
  process.env.NEXT_PUBLIC_MONOLITH_API_URL ||
  "https://monolith-postbacks.adithyakrishnan.com"
).replace(/\/$/, "");

const APP_ID_RE = /^[a-z0-9][a-z0-9-]*$/;
const DOMAIN_RE = /^[a-z0-9_]+$/;

async function apiJson<T>(
  path: string,
  key: string,
  init?: RequestInit
): Promise<{ ok: boolean; status: number; data: T | null }> {
  try {
    const res = await fetch(`${MONOLITH_API_URL}${path}`, {
      ...init,
      cache: "no-store",
      headers: {
        Authorization: `Bearer ${key}`,
        ...(init?.headers ?? {}),
      },
    });
    const text = await res.text();
    const data = text ? (JSON.parse(text) as T) : null;
    return { ok: res.ok, status: res.status, data };
  } catch {
    return { ok: false, status: 502, data: null };
  }
}

export async function GET(): Promise<Response> {
  const session = await auth();
  const email = session?.user?.email?.trim().toLowerCase();
  if (!email) {
    return Response.json({ authenticated: false, provisioned: false }, { status: 401 });
  }
  const client = await resolveClientForEmail(email);
  return Response.json({
    authenticated: true,
    provisioned: Boolean(client),
    email,
  });
}

export async function POST(req: Request): Promise<Response> {
  const session = await auth();
  const email = session?.user?.email?.trim().toLowerCase();
  if (!email) {
    return Response.json({ error: "Sign in with Google first" }, { status: 401 });
  }

  const existingAccess = await resolveClientForEmail(email);

  const bearer = ownerKey();
  if (!bearer) {
    return Response.json({ error: "Monolith admin key not configured" }, { status: 500 });
  }

  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return Response.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const id = String(body.id ?? "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]/g, "-")
    .replace(/^-+|-+$/g, "");
  if (!id || !APP_ID_RE.test(id)) {
    return Response.json(
      { error: "App ID must start with a letter or digit and use lowercase letters, numbers, or dashes." },
      { status: 400 }
    );
  }

  const domain =
    String(body.domain ?? "usage")
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9_]/g, "_")
      .replace(/^_+|_+$/g, "") || "usage";
  if (!DOMAIN_RE.test(domain)) {
    return Response.json({ error: "Invalid domain name" }, { status: 400 });
  }

  const rawEvents = Array.isArray(body.events)
    ? body.events.map(String)
    : String(body.events ?? "EVENT_CREATED, EVENT_UPDATED")
        .split(",")
        .map((s) => s.trim());
  const eventList = Array.from(
    new Set(
      rawEvents
        .map((s) => s.trim().toUpperCase().replace(/[^A-Z0-9_:]/g, "_"))
        .filter(Boolean)
    )
  );
  if (eventList.length === 0) {
    return Response.json({ error: "Provide at least one event name" }, { status: 400 });
  }

  // Prevent hijacking an already-registered app
  const listRes = await apiJson<{ apps?: Array<{ id: string }> }>("/api/v1/admin/apps", bearer);
  if (!listRes.ok) {
    return Response.json({ error: "Could not verify existing apps" }, { status: 502 });
  }
  if ((listRes.data?.apps ?? []).some((a) => a.id.toLowerCase() === id)) {
    return Response.json(
      { error: `App "${id}" already exists. Choose a different ID or ask an admin for viewer access.` },
      { status: 409 }
    );
  }

  const eventsMap = { [domain]: eventList };
  const createRes = await apiJson<{ apiKey?: string; keyPrefix?: string; detail?: string; message?: string }>(
    "/api/v1/admin/apps",
    bearer,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id,
        events: eventsMap,
        hasReadback: true,
        readbackReports: ["audit-log", "event-type-summary", "daily-volume", "user-activity"],
      }),
    }
  );
  if (!createRes.ok) {
    return Response.json(
      { error: createRes.data?.detail || createRes.data?.message || `monolith-api HTTP ${createRes.status}` },
      { status: createRes.status }
    );
  }

  let nextScope = id;
  let nextRole = "admin";
  if (existingAccess) {
    const prevScopes = parseScopes(existingAccess.scope);
    if (prevScopes.includes("all")) {
      nextScope = "all";
      nextRole = existingAccess.role ?? "admin";
    } else {
      nextScope = Array.from(new Set([...prevScopes, id])).join(",");
      nextRole = "admin";
    }
  }

  const userRes = await apiJson<{ detail?: string; message?: string }>("/api/v1/admin/users", bearer, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, scope: nextScope, role: nextRole }),
  });
  if (!userRes.ok) {
    return Response.json(
      { error: userRes.data?.detail || userRes.data?.message || `Could not assign user (HTTP ${userRes.status})` },
      { status: userRes.status }
    );
  }

  invalidateClientCache();
  await Promise.all([
    postback({
      eventType: "APP_CREATED",
      email,
      entityId: id,
      payload: { appId: id, selfOnboarded: true, domains: [domain] },
    }),
    postback({
      eventType: "USER_UPDATED",
      email,
      entityId: email,
      payload: { targetEmail: email, scope: nextScope, role: nextRole, selfOnboarded: true },
    }),
  ]);

  return Response.json({
    ok: true,
    id,
    apiKey: createRes.data?.apiKey,
    keyPrefix: createRes.data?.keyPrefix,
    events: eventsMap,
  });
}
