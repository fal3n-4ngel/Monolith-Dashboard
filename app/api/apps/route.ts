import { auth } from "@/lib/nextauth";
import {
  hasAppScope,
  invalidateClientCache,
  listEnvClients,
  normalizeRole,
  ownerKey,
  parseScopes,
  resolveClientForEmail,
  type WorkspaceRole,
} from "@/lib/dashboard-clients";
import { wrapSecret } from "@/lib/envelope-crypto";
import { postback } from "@/lib/postback";

const MONOLITH_API_URL = (
  process.env.MONOLITH_API_URL ||
  process.env.NEXT_PUBLIC_MONOLITH_API_URL ||
  "https://monolith-postbacks.adithyakrishnan.com"
).replace(/\/$/, "");

function isAdmin(role?: WorkspaceRole, scope?: string): boolean {
  const effective = normalizeRole(role, scope === "all" ? "admin" : "viewer");
  return effective === "admin";
}

function canManageApp(current: { role?: WorkspaceRole; scope: string }, targetAppId: string): boolean {
  if (!isAdmin(current.role, current.scope)) return false;
  return hasAppScope(current.scope, targetAppId);
}

async function apiJson<T>(path: string, key: string, init?: RequestInit): Promise<{ ok: boolean; status: number; data: T | null }> {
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
  const current = await resolveClientForEmail(session?.user?.email);
  if (!current) return Response.json({ error: "unauthorized" }, { status: 401 });

  const admin = isAdmin(current.role, current.scope);
  const globalAdmin = admin && parseScopes(current.scope).includes("all");
  const bearer = ownerKey();

  const [appsRes, usersRes, encRes] = bearer
    ? await Promise.all([
        apiJson<{
          apps?: Array<{
            id: string;
            events?: Record<string, string[]>;
            hasReadback?: boolean;
            activeKeys?: Array<{ keyId: string; prefix: string; createdAt: string }>;
          }>;
        }>("/api/v1/admin/apps", bearer),
        admin
          ? apiJson<{
              users?: Array<{ email: string; scope: string; role: string }>;
            }>("/api/v1/admin/users", bearer)
          : Promise.resolve({ ok: false, status: 403, data: null }),
        admin
          ? apiJson<{
              encryption?: Record<
                string,
                {
                  hkdfSalt?: string;
                  hkdfInfo?: string;
                  wrappedKeys?: Array<{ id: string; label: string; createdAt: string }>;
                }
              >;
            }>("/api/v1/admin/apps/encryption", bearer)
          : Promise.resolve({ ok: false, status: 403, data: null }),
      ])
    : [
        { ok: false, status: 500, data: null },
        { ok: false, status: 403, data: null },
        { ok: false, status: 403, data: null },
      ];

  const DEFAULT_APPS = [
    { id: "continuum-home", name: "continuum-home" },
    { id: "monolith-dashboard", name: "monolith-dashboard" },
    { id: "chayakudikanpooyalo", name: "chayakudikanpooyalo" },
  ];

  const encByApp = admin ? encRes.data?.encryption ?? {} : {};
  const sourceApps = appsRes.ok && Array.isArray(appsRes.data?.apps) ? appsRes.data.apps : DEFAULT_APPS;
  const visibleSourceApps =
    globalAdmin
      ? sourceApps
      : sourceApps.filter((a) => hasAppScope(current.scope, a.id));

  const apps = visibleSourceApps.map((a) => {
    const enc = encByApp[a.id.toLowerCase()];
    return {
      id: a.id,
      name: a.id,
      events: "events" in a ? a.events : undefined,
      hasReadback: "hasReadback" in a ? a.hasReadback : undefined,
      activeKeys: admin && "activeKeys" in a ? a.activeKeys : undefined,
      encryption:
        admin && enc
          ? {
              hkdfSalt: enc.hkdfSalt,
              hkdfInfo: enc.hkdfInfo,
              keys: (enc.wrappedKeys ?? []).map((wk) => ({
                id: wk.id,
                label: wk.label,
                createdAt: wk.createdAt,
              })),
            }
          : undefined,
    };
  });

  // Merge Firestore users with env-var owner/static overrides (admins see all; others see only themselves)
  const selfEmail = (session?.user?.email ?? "").trim().toLowerCase();
  const userMap = new Map<string, { email: string; scope: string; role: WorkspaceRole }>();
  if (globalAdmin) {
    for (const [email, c] of Object.entries(listEnvClients())) {
      userMap.set(email, {
        email,
        scope: c.scope,
        role: normalizeRole(c.role, c.scope === "all" ? "admin" : "viewer"),
      });
    }
    for (const u of usersRes.data?.users ?? []) {
      const norm = u.email.trim().toLowerCase();
      userMap.set(norm, {
        email: norm,
        scope: u.scope,
        role: normalizeRole(u.role, "viewer"),
      });
    }
  } else if (admin) {
    const adminScopes = parseScopes(current.scope);
    for (const u of usersRes.data?.users ?? []) {
      const targetScopes = parseScopes(u.scope);
      if (targetScopes.includes("all")) continue;
      if (!targetScopes.some((s) => adminScopes.includes(s))) continue;
      const norm = u.email.trim().toLowerCase();
      userMap.set(norm, {
        email: norm,
        scope: u.scope,
        role: normalizeRole(u.role, "viewer"),
      });
    }
  } else if (selfEmail) {
    userMap.set(selfEmail, {
      email: selfEmail,
      scope: current.scope,
      role: normalizeRole(current.role, "viewer"),
    });
  }

  return Response.json({
    apps,
    users: Array.from(userMap.values()),
    canManage: admin,
    isGlobalAdmin: globalAdmin,
    apiSynced: appsRes.ok,
  });
}

export async function POST(req: Request): Promise<Response> {
  const session = await auth();
  const current = await resolveClientForEmail(session?.user?.email);
  if (!current || !isAdmin(current.role, current.scope)) {
    return Response.json({ error: "forbidden", message: "Admin access required" }, { status: 403 });
  }
  const bearer = current.key || ownerKey();
  if (!bearer) return Response.json({ error: "No admin API key configured" }, { status: 500 });
  const actorEmail = (session?.user?.email ?? "").trim().toLowerCase();

  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return Response.json({ error: "invalid_json" }, { status: 400 });
  }

  const kind = body.kind;

  if (kind === "app") {
    if (current.scope !== "all") {
      return Response.json({ error: "Only global admins can register additional apps" }, { status: 403 });
    }
    const id = String(body.id ?? "")
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9-_]/g, "-");
    const events =
      body.events && typeof body.events === "object"
        ? (body.events as Record<string, string[]>)
        : {};
    const hasReadback = Boolean(body.hasReadback);
    const readbackReports = Array.isArray(body.readbackReports)
      ? body.readbackReports.map(String)
      : ["audit-log", "daily-volume"];

    if (!id) return Response.json({ error: "App ID is required" }, { status: 400 });

    const res = await apiJson<{ apiKey?: string; keyPrefix?: string; detail?: string; message?: string }>(
      "/api/v1/admin/apps",
      bearer,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, events, hasReadback, readbackReports }),
      }
    );
    if (!res.ok) {
      return Response.json(
        { error: res.data?.detail || res.data?.message || `monolith-api HTTP ${res.status}` },
        { status: res.status }
      );
    }
    await postback({
      eventType: "APP_CREATED",
      email: actorEmail,
      entityId: id,
      payload: { appId: id, hasReadback, domains: Object.keys(events) },
    });
    return Response.json({ ok: true, apiSynced: true, apiKey: res.data?.apiKey, keyPrefix: res.data?.keyPrefix });
  }

  if (kind === "rotate-key") {
    const id = String(body.id ?? "").trim().toLowerCase();
    if (!id) return Response.json({ error: "App ID is required" }, { status: 400 });
    if (!canManageApp(current, id)) {
      return Response.json({ error: "forbidden", message: "You can only manage your scoped app" }, { status: 403 });
    }
    const res = await apiJson<{ apiKey?: string; keyPrefix?: string; detail?: string; message?: string }>(
      `/api/v1/admin/apps/${encodeURIComponent(id)}/rotate-key`,
      bearer,
      { method: "POST" }
    );
    if (!res.ok) {
      return Response.json(
        { error: res.data?.detail || res.data?.message || `monolith-api HTTP ${res.status}` },
        { status: res.status }
      );
    }
    await postback({
      eventType: "APP_KEY_UPDATED",
      email: actorEmail,
      entityId: id,
      payload: { appId: id, keyPrefix: res.data?.keyPrefix },
    });
    return Response.json({ ok: true, apiKey: res.data?.apiKey, keyPrefix: res.data?.keyPrefix });
  }

  if (kind === "add-encryption-key") {
    const appId = String(body.appId ?? "").trim().toLowerCase();
    const label = String(body.label ?? "prd").trim() || "prd";
    const secret = String(body.secret ?? "").trim();
    const hkdfSalt = String(body.hkdfSalt ?? "").trim() || undefined;
    const hkdfInfo = String(body.hkdfInfo ?? "").trim() || undefined;
    if (!appId || !secret) {
      return Response.json({ error: "App ID and encryption secret are required" }, { status: 400 });
    }
    if (!canManageApp(current, appId)) {
      return Response.json({ error: "forbidden", message: "You can only manage your scoped app" }, { status: 403 });
    }
    const res = await apiJson<{ detail?: string; message?: string }>(
      `/api/v1/admin/apps/${encodeURIComponent(appId)}/encryption`,
      bearer,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          label,
          wrappedSecret: wrapSecret(secret),
          hkdfSalt,
          hkdfInfo,
        }),
      }
    );
    if (!res.ok) {
      return Response.json(
        { error: res.data?.detail || res.data?.message || `monolith-api HTTP ${res.status}` },
        { status: res.status }
      );
    }
    invalidateClientCache();
    await postback({
      eventType: "ENCRYPTION_KEY_ADDED",
      email: actorEmail,
      entityId: appId,
      payload: { appId, label },
    });
    return Response.json({ ok: true });
  }

  if (kind === "user") {
    const email = String(body.email ?? "").trim().toLowerCase();
    const scope = String(body.scope ?? "").trim();
    const role = normalizeRole(body.role, "viewer");
    if (!email || !email.includes("@")) {
      return Response.json({ error: "Valid email is required" }, { status: 400 });
    }
    if (!scope) return Response.json({ error: "App scope is required" }, { status: 400 });
    if (!parseScopes(current.scope).includes("all")) {
      const requestedScopes = parseScopes(scope);
      const allowedScopes = parseScopes(current.scope);
      if (
        requestedScopes.length === 0 ||
        requestedScopes.includes("all") ||
        !requestedScopes.every((s) => allowedScopes.includes(s))
      ) {
        return Response.json({ error: "forbidden", message: "You can only assign users to your scoped apps" }, { status: 403 });
      }
    }

    const res = await apiJson<{ detail?: string; message?: string }>("/api/v1/admin/users", bearer, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, scope, role }),
    });
    if (!res.ok) {
      return Response.json(
        { error: res.data?.detail || res.data?.message || `monolith-api HTTP ${res.status}` },
        { status: res.status }
      );
    }
    invalidateClientCache();
    await postback({
      eventType: "USER_UPDATED",
      email: actorEmail,
      entityId: email,
      payload: { targetEmail: email, scope, role },
    });
    return Response.json({ ok: true });
  }

  return Response.json({ error: "Unknown action kind" }, { status: 400 });
}

export async function PATCH(req: Request): Promise<Response> {
  const session = await auth();
  const current = await resolveClientForEmail(session?.user?.email);
  if (!current || !isAdmin(current.role, current.scope)) {
    return Response.json({ error: "forbidden", message: "Admin access required" }, { status: 403 });
  }
  const bearer = current.key || ownerKey();
  if (!bearer) return Response.json({ error: "No admin API key configured" }, { status: 500 });
  const actorEmail = (session?.user?.email ?? "").trim().toLowerCase();

  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return Response.json({ error: "invalid_json" }, { status: 400 });
  }

  const kind = body.kind;
  if (kind === "update-app") {
    const id = String(body.id ?? "").trim().toLowerCase();
    if (!id) return Response.json({ error: "App ID is required" }, { status: 400 });
    if (!canManageApp(current, id)) {
      return Response.json({ error: "forbidden", message: "You can only manage your scoped app" }, { status: 403 });
    }
    const events =
      body.events && typeof body.events === "object"
        ? (body.events as Record<string, string[]>)
        : {};
    const hasReadback = Boolean(body.hasReadback);
    const readbackReports = Array.isArray(body.readbackReports)
      ? body.readbackReports.map(String)
      : ["audit-log", "daily-volume"];

    const res = await apiJson<{ detail?: string; message?: string }>(
      `/api/v1/admin/apps/${encodeURIComponent(id)}`,
      bearer,
      {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, events, hasReadback, readbackReports }),
      }
    );
    if (!res.ok) {
      return Response.json(
        { error: res.data?.detail || res.data?.message || `monolith-api HTTP ${res.status}` },
        { status: res.status }
      );
    }
    await postback({
      eventType: "APP_UPDATED",
      email: actorEmail,
      entityId: id,
      payload: { appId: id, hasReadback, domains: Object.keys(events) },
    });
    return Response.json({ ok: true });
  }

  const email = String(body.email ?? "").trim().toLowerCase();
  if (!email) return Response.json({ error: "Email is required" }, { status: 400 });

  const existing = await resolveClientForEmail(email);
  const scope =
    body.scope !== undefined
      ? String(body.scope).trim()
      : existing?.scope ?? "all";
  const role =
    body.role !== undefined
      ? normalizeRole(body.role, "viewer")
      : normalizeRole(existing?.role, "viewer");

  if (!parseScopes(current.scope).includes("all")) {
    const allowedScopes = parseScopes(current.scope);
    const existingScopes = existing ? parseScopes(existing.scope) : [];
    const nextScopes = parseScopes(scope);
    if (
      (existing && (existingScopes.includes("all") || !existingScopes.some((s) => allowedScopes.includes(s)))) ||
      nextScopes.length === 0 ||
      nextScopes.includes("all") ||
      !nextScopes.every((s) => allowedScopes.includes(s))
    ) {
      return Response.json({ error: "forbidden", message: "You can only manage users in your scoped apps" }, { status: 403 });
    }
  }

  const res = await apiJson<{ detail?: string; message?: string }>("/api/v1/admin/users", bearer, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, scope, role }),
  });
  if (!res.ok) {
    return Response.json(
      { error: res.data?.detail || res.data?.message || `monolith-api HTTP ${res.status}` },
      { status: res.status }
    );
  }
  invalidateClientCache();
  await postback({
    eventType: "USER_UPDATED",
    email: actorEmail,
    entityId: email,
    payload: { targetEmail: email, scope, role },
  });
  return Response.json({ ok: true });
}

export async function DELETE(req: Request): Promise<Response> {
  const session = await auth();
  const current = await resolveClientForEmail(session?.user?.email);
  if (!current || !isAdmin(current.role, current.scope)) {
    return Response.json({ error: "forbidden", message: "Admin access required" }, { status: 403 });
  }
  const bearer = current.key || ownerKey();
  if (!bearer) return Response.json({ error: "No admin API key configured" }, { status: 500 });
  const actorEmail = (session?.user?.email ?? "").trim().toLowerCase();

  const { searchParams } = new URL(req.url);
  const kind = searchParams.get("kind");

  if (kind === "app") {
    const id = searchParams.get("id")?.trim().toLowerCase();
    if (!id) return Response.json({ error: "App id required" }, { status: 400 });
    if (!canManageApp(current, id)) {
      return Response.json({ error: "forbidden", message: "You can only manage your scoped app" }, { status: 403 });
    }
    const res = await apiJson<{ detail?: string; message?: string }>(
      `/api/v1/admin/apps/${encodeURIComponent(id)}`,
      bearer,
      { method: "DELETE" }
    );
    if (!res.ok) {
      return Response.json(
        { error: res.data?.detail || res.data?.message || `monolith-api HTTP ${res.status}` },
        { status: res.status }
      );
    }
    await postback({
      eventType: "APP_DELETED",
      email: actorEmail,
      entityId: id,
      payload: { appId: id },
    });
    return Response.json({ ok: true });
  }

  if (kind === "encryption-key") {
    const appId = searchParams.get("appId")?.trim().toLowerCase();
    const keyId = searchParams.get("keyId")?.trim();
    if (!appId || !keyId) return Response.json({ error: "appId and keyId required" }, { status: 400 });
    if (!canManageApp(current, appId)) {
      return Response.json({ error: "forbidden", message: "You can only manage your scoped app" }, { status: 403 });
    }
    const res = await apiJson(
      `/api/v1/admin/apps/${encodeURIComponent(appId)}/encryption/${encodeURIComponent(keyId)}`,
      bearer,
      { method: "DELETE" }
    );
    if (!res.ok) return Response.json({ error: `monolith-api HTTP ${res.status}` }, { status: res.status });
    invalidateClientCache();
    await postback({
      eventType: "ENCRYPTION_KEY_DELETED",
      email: actorEmail,
      entityId: appId,
      payload: { appId, keyId },
    });
    return Response.json({ ok: true });
  }

  if (kind === "user") {
    const email = searchParams.get("email")?.trim().toLowerCase();
    if (!email) return Response.json({ error: "Email required" }, { status: 400 });
    if (email === session?.user?.email?.trim().toLowerCase()) {
      return Response.json({ error: "Cannot remove your own admin access" }, { status: 400 });
    }
    if (!parseScopes(current.scope).includes("all")) {
      const target = await resolveClientForEmail(email);
      const allowedScopes = parseScopes(current.scope);
      const targetScopes = target ? parseScopes(target.scope) : [];
      if (!target || targetScopes.includes("all") || !targetScopes.some((s) => allowedScopes.includes(s))) {
        return Response.json({ error: "forbidden", message: "You can only remove users in your scoped apps" }, { status: 403 });
      }
    }
    const res = await apiJson(`/api/v1/admin/users?email=${encodeURIComponent(email)}`, bearer, {
      method: "DELETE",
    });
    if (!res.ok) return Response.json({ error: `monolith-api HTTP ${res.status}` }, { status: res.status });
    invalidateClientCache();
    await postback({
      eventType: "USER_REMOVED",
      email: actorEmail,
      entityId: email,
      payload: { targetEmail: email },
    });
    return Response.json({ ok: true });
  }

  return Response.json({ error: "Unknown kind" }, { status: 400 });
}
