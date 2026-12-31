import crypto from "node:crypto";
import { auth } from "@/lib/nextauth";
import {
  clientForEmail,
  listAllClients,
  normalizeRole,
  ownerKey,
  readAppAccessStore,
  writeAppAccessStore,
  type WorkspaceRole,
} from "@/lib/dashboard-clients";
import { wrapSecret } from "@/lib/envelope-crypto";

const MONOLITH_API_URL = (
  process.env.MONOLITH_API_URL ||
  process.env.NEXT_PUBLIC_MONOLITH_API_URL ||
  "https://monolith-postbacks.adithyakrishnan.com"
).replace(/\/$/, "");

function isAdmin(email?: string | null): boolean {
  const client = clientForEmail(email);
  if (!client) return false;
  return client.role === "admin" || client.scope.toLowerCase() === "all";
}

function validRole(role: unknown): WorkspaceRole {
  return normalizeRole(role, "viewer");
}

interface RemoteAppView {
  id: string;
  events?: Record<string, string[]>;
  hasReadback?: boolean;
  readbackReports?: string[];
  activeKeys?: Array<{ keyId: string; appId: string; prefix: string; createdAt: string }>;
}

export async function GET(): Promise<Response> {
  const session = await auth();
  const current = clientForEmail(session?.user?.email);
  if (!current) return Response.json({ error: "unauthorized" }, { status: 401 });

  const store = readAppAccessStore();
  const clients = listAllClients();
  const admin = isAdmin(session?.user?.email);

  let remoteApps: RemoteAppView[] | null = null;
  if (admin && current.key) {
    try {
      const res = await fetch(`${MONOLITH_API_URL}/api/v1/admin/apps`, {
        headers: { Authorization: `Bearer ${current.key}` },
        cache: "no-store",
      });
      if (res.ok) {
        const data = (await res.json()) as { apps?: RemoteAppView[] };
        if (Array.isArray(data.apps)) remoteApps = data.apps;
      }
    } catch {
      // monolith-api unreachable or not yet updated; fall back to local store
    }
  }

  const appMap = new Map<
    string,
    {
      id: string;
      name: string;
      description?: string;
      events?: Record<string, string[]>;
      hasReadback?: boolean;
      activeKeys?: Array<{ keyId: string; prefix: string; createdAt: string }>;
      encryption?: {
        hkdfSalt?: string;
        hkdfInfo?: string;
        keys: Array<{ id: string; label: string; createdAt: string }>;
      };
    }
  >();

  for (const a of store.apps) {
    appMap.set(a.id, {
      id: a.id,
      name: a.name,
      description: a.description,
      encryption: a.encryption
        ? {
            hkdfSalt: a.encryption.hkdfSalt,
            hkdfInfo: a.encryption.hkdfInfo,
            keys: a.encryption.wrappedKeys.map((wk) => ({
              id: wk.id,
              label: wk.label,
              createdAt: wk.createdAt,
            })),
          }
        : undefined,
    });
  }
  if (remoteApps) {
    for (const r of remoteApps) {
      const existing = appMap.get(r.id);
      appMap.set(r.id, {
        id: r.id,
        name: existing?.name || r.id,
        description: existing?.description,
        events: r.events,
        hasReadback: r.hasReadback,
        activeKeys: r.activeKeys,
        encryption: existing?.encryption,
      });
    }
  }

  const users = Object.entries(clients).map(([email, c]) => ({
    email,
    scope: c.scope,
    role: normalizeRole(c.role, c.scope === "all" ? "admin" : "viewer"),
    hasCustomKey: Boolean(c.key && c.key !== ownerKey()),
  }));

  const envPayload: Record<string, { scope: string; key: string; role: WorkspaceRole }> = {};
  for (const [email, c] of Object.entries(clients)) {
    envPayload[email] = {
      scope: c.scope,
      key: c.key,
      role: normalizeRole(c.role, c.scope === "all" ? "admin" : "viewer"),
    };
  }

  return Response.json({
    apps: Array.from(appMap.values()),
    users,
    canManage: admin,
    apiSynced: remoteApps !== null,
    envJson: JSON.stringify(envPayload),
  });
}

export async function POST(req: Request): Promise<Response> {
  const session = await auth();
  const current = clientForEmail(session?.user?.email);
  if (!current || !isAdmin(session?.user?.email)) {
    return Response.json({ error: "forbidden", message: "Admin access required" }, { status: 403 });
  }

  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return Response.json({ error: "invalid_json" }, { status: 400 });
  }

  const store = readAppAccessStore();
  const kind = body.kind;

  if (kind === "app") {
    const id = String(body.id ?? "")
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9-_]/g, "-");
    const name = String(body.name ?? "").trim() || id;
    const description = String(body.description ?? "").trim() || undefined;
    const events =
      body.events && typeof body.events === "object"
        ? (body.events as Record<string, string[]>)
        : {};
    const hasReadback = Boolean(body.hasReadback);
    const readbackReports = Array.isArray(body.readbackReports)
      ? body.readbackReports.map(String)
      : ["audit-log", "daily-volume"];

    if (!id) return Response.json({ error: "App ID is required" }, { status: 400 });

    let apiKey: string | undefined;
    let keyPrefix: string | undefined;
    let apiSynced = false;

    if (current.key) {
      try {
        const res = await fetch(`${MONOLITH_API_URL}/api/v1/admin/apps`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${current.key}`,
          },
          body: JSON.stringify({ id, events, hasReadback, readbackReports }),
        });
        const data = (await res.json().catch(() => null)) as
          | { apiKey?: string; keyPrefix?: string; detail?: string; message?: string }
          | null;
        if (!res.ok) {
          return Response.json(
            { error: data?.detail || data?.message || `monolith-api HTTP ${res.status}` },
            { status: res.status }
          );
        }
        apiKey = data?.apiKey;
        keyPrefix = data?.keyPrefix;
        apiSynced = true;
      } catch {
        // monolith-api unreachable; still save locally
      }
    }

    if (!store.apps.some((a) => a.id === id)) {
      store.apps.push({ id, name, description });
    }
    const persisted = writeAppAccessStore(store);
    return Response.json({ ok: true, persisted, apiSynced, apiKey, keyPrefix, apps: store.apps });
  }

  if (kind === "rotate-key") {
    const id = String(body.id ?? "").trim().toLowerCase();
    if (!id) return Response.json({ error: "App ID is required" }, { status: 400 });
    if (!current.key) return Response.json({ error: "No admin API key configured" }, { status: 500 });

    try {
      const res = await fetch(`${MONOLITH_API_URL}/api/v1/admin/apps/${encodeURIComponent(id)}/rotate-key`, {
        method: "POST",
        headers: { Authorization: `Bearer ${current.key}` },
      });
      const data = (await res.json().catch(() => null)) as
        | { apiKey?: string; keyPrefix?: string; detail?: string; message?: string }
        | null;
      if (!res.ok) {
        return Response.json(
          { error: data?.detail || data?.message || `monolith-api HTTP ${res.status}` },
          { status: res.status }
        );
      }
      return Response.json({ ok: true, apiKey: data?.apiKey, keyPrefix: data?.keyPrefix });
    } catch {
      return Response.json({ error: "Could not reach monolith-api" }, { status: 502 });
    }
  }

  if (kind === "add-encryption-key") {
    const appId = String(body.appId ?? "").trim().toLowerCase();
    const label = String(body.label ?? "prd").trim() || "prd";
    const secret = String(body.secret ?? "").trim();
    const hkdfSalt = String(body.hkdfSalt ?? "").trim() || undefined;
    const hkdfInfo = String(body.hkdfInfo ?? "").trim() || undefined;
    if (!appId) return Response.json({ error: "App ID is required" }, { status: 400 });
    if (!secret) return Response.json({ error: "Encryption secret is required" }, { status: 400 });

    let target = store.apps.find((a) => a.id === appId);
    if (!target) {
      target = { id: appId, name: appId };
      store.apps.push(target);
    }
    const existingKeys = target.encryption?.wrappedKeys ?? [];
    target.encryption = {
      hkdfSalt: hkdfSalt ?? target.encryption?.hkdfSalt,
      hkdfInfo: hkdfInfo ?? target.encryption?.hkdfInfo,
      wrappedKeys: [
        {
          id: crypto.randomUUID(),
          label,
          wrappedSecret: wrapSecret(secret),
          createdAt: new Date().toISOString(),
        },
        ...existingKeys,
      ],
    };
    const persisted = writeAppAccessStore(store);
    return Response.json({ ok: true, persisted });
  }

  if (kind === "user") {
    const email = String(body.email ?? "").trim().toLowerCase();
    const scope = String(body.scope ?? "").trim();
    const role = validRole(body.role);
    const key = String(body.key ?? "").trim() || undefined;
    if (!email || !email.includes("@")) {
      return Response.json({ error: "Valid email is required" }, { status: 400 });
    }
    if (!scope) {
      return Response.json({ error: "App scope is required" }, { status: 400 });
    }
    store.users[email] = { scope, role, ...(key ? { key } : {}) };
    const persisted = writeAppAccessStore(store);
    return Response.json({ ok: true, persisted });
  }

  return Response.json({ error: "Unknown action kind" }, { status: 400 });
}

export async function PATCH(req: Request): Promise<Response> {
  const session = await auth();
  if (!isAdmin(session?.user?.email)) {
    return Response.json({ error: "forbidden", message: "Admin access required" }, { status: 403 });
  }

  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return Response.json({ error: "invalid_json" }, { status: 400 });
  }

  const email = String(body.email ?? "").trim().toLowerCase();
  if (!email) return Response.json({ error: "Email is required" }, { status: 400 });

  const store = readAppAccessStore();
  const existing = store.users[email] ?? clientForEmail(email);
  if (!existing) return Response.json({ error: "User not found" }, { status: 404 });

  const scope = body.scope !== undefined ? String(body.scope).trim() : existing.scope;
  const role = body.role !== undefined ? validRole(body.role) : existing.role ?? "viewer";
  store.users[email] = {
    scope,
    role,
    ...(store.users[email]?.key ? { key: store.users[email].key } : {}),
  };

  const persisted = writeAppAccessStore(store);
  return Response.json({ ok: true, persisted });
}

export async function DELETE(req: Request): Promise<Response> {
  const session = await auth();
  if (!isAdmin(session?.user?.email)) {
    return Response.json({ error: "forbidden", message: "Admin access required" }, { status: 403 });
  }

  const { searchParams } = new URL(req.url);
  const kind = searchParams.get("kind");
  const store = readAppAccessStore();

  if (kind === "app") {
    const id = searchParams.get("id")?.trim();
    if (!id) return Response.json({ error: "App id required" }, { status: 400 });
    store.apps = store.apps.filter((a) => a.id !== id);
    const persisted = writeAppAccessStore(store);
    return Response.json({ ok: true, persisted });
  }

  if (kind === "encryption-key") {
    const appId = searchParams.get("appId")?.trim().toLowerCase();
    const keyId = searchParams.get("keyId")?.trim();
    if (!appId || !keyId) return Response.json({ error: "appId and keyId required" }, { status: 400 });
    const target = store.apps.find((a) => a.id === appId);
    if (target?.encryption) {
      target.encryption.wrappedKeys = target.encryption.wrappedKeys.filter((k) => k.id !== keyId);
    }
    const persisted = writeAppAccessStore(store);
    return Response.json({ ok: true, persisted });
  }

  if (kind === "user") {
    const email = searchParams.get("email")?.trim().toLowerCase();
    if (!email) return Response.json({ error: "Email required" }, { status: 400 });
    if (email === session?.user?.email?.trim().toLowerCase()) {
      return Response.json({ error: "Cannot remove your own admin access" }, { status: 400 });
    }
    delete store.users[email];
    const persisted = writeAppAccessStore(store);
    return Response.json({ ok: true, persisted });
  }

  return Response.json({ error: "Unknown kind" }, { status: 400 });
}
