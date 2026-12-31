import { unwrapSecret } from "@/lib/envelope-crypto";

// Maps a signed-in Google identity to what it may see in the workspace.
//
// Sources (checked in order):
//   1. ALLOWED_EMAIL / DASHBOARD_CLIENTS env vars (solo owner or static overrides)
//   2. Firestore `monolith_users` via monolith-api (/api/v1/admin/users/resolve)
//
// Roles:
//   - viewer:          Normal viewer — audit log metadata only (cannot decrypt payload.encrypted).
//   - elevated_viewer: Elevated viewer — can decrypt payload.encrypted + run reports.
//   - admin:           Full access — elevated_viewer + Manage Apps (/apps).

export type WorkspaceRole = "admin" | "elevated_viewer" | "viewer";

export interface DashboardClient {
  scope: string;
  key: string;
  role?: WorkspaceRole;
}

export interface UnwrappedAppEncryption {
  hkdfSalt: string;
  hkdfInfo: string;
  keys: Array<{ label: string; secret: string }>;
}

const MONOLITH_API_URL = (
  process.env.MONOLITH_API_URL ||
  process.env.NEXT_PUBLIC_MONOLITH_API_URL ||
  "https://monolith-postbacks.adithyakrishnan.com"
).replace(/\/$/, "");

export function ownerKey(): string {
  return (
    process.env.MONOLITH_API_KEY ||
    process.env.CONTINUUM_BEARER_TOKEN ||
    process.env.CONTINUUM_API_KEY ||
    process.env.API_KEY ||
    ""
  ).trim();
}

export function normalizeRole(raw: unknown, fallback: WorkspaceRole = "viewer"): WorkspaceRole {
  if (raw === "admin" || raw === "elevated_viewer" || raw === "viewer") return raw;
  if (raw === "editor") return "elevated_viewer";
  return fallback;
}

export function canDecryptPayloads(client: DashboardClient | null | undefined): boolean {
  if (!client) return false;
  const effective = client.role ?? (client.scope === "all" ? "admin" : "viewer");
  return effective === "admin" || effective === "elevated_viewer";
}

export function parseScopes(scope: string | undefined | null): string[] {
  if (!scope) return [];
  return scope
    .split(",")
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
}

export function hasAppScope(scope: string | undefined | null, appId: string): boolean {
  const scopes = parseScopes(scope);
  return scopes.includes("all") || scopes.includes(appId.trim().toLowerCase());
}

function parse(): Record<string, DashboardClient> {
  const out: Record<string, DashboardClient> = {};

  const raw = process.env.DASHBOARD_CLIENTS?.trim();
  if (raw) {
    let parsed: unknown;
    try {
      parsed = JSON.parse(raw);
    } catch {
      throw new Error("DASHBOARD_CLIENTS is not valid JSON");
    }
    if (parsed && typeof parsed === "object") {
      for (const [email, value] of Object.entries(parsed as Record<string, unknown>)) {
        if (value && typeof value === "object") {
          const v = value as { scope?: unknown; key?: unknown; role?: unknown };
          const scope = String(v.scope ?? "").trim();
          const key = String(v.key ?? "").trim();
          if (scope && key) {
            const client: DashboardClient = { scope, key };
            if (v.role === "admin" || v.role === "elevated_viewer" || v.role === "viewer" || v.role === "editor") {
              client.role = normalizeRole(v.role);
            }
            out[email.trim().toLowerCase()] = client;
          }
        }
      }
    }
  }

  const owner = process.env.ALLOWED_EMAIL?.trim().toLowerCase();
  const key = ownerKey();
  if (owner && key && !out[owner]) {
    out[owner] = { scope: "all", key };
  }

  return out;
}

let cache: Record<string, DashboardClient> | null = null;
const remoteUserCache = new Map<string, { client: DashboardClient | null; fetchedAt: number }>();
let remoteEncCache: { map: Record<string, UnwrappedAppEncryption>; fetchedAt: number } | null = null;

export function invalidateClientCache(): void {
  cache = null;
  remoteUserCache.clear();
  remoteEncCache = null;
}

export function clientForEmail(email?: string | null): DashboardClient | null {
  if (!email) return null;
  cache ??= parse();
  return cache[email.trim().toLowerCase()] ?? null;
}

export async function resolveClientForEmail(email?: string | null): Promise<DashboardClient | null> {
  if (!email) return null;
  const syncHit = clientForEmail(email);
  if (syncHit) return syncHit;

  const norm = email.trim().toLowerCase();
  const cached = remoteUserCache.get(norm);
  if (cached && Date.now() - cached.fetchedAt < 30_000) {
    return cached.client;
  }

  const key = ownerKey();
  if (!key) return null;

  try {
    const res = await fetch(
      `${MONOLITH_API_URL}/api/v1/admin/users/resolve?email=${encodeURIComponent(norm)}`,
      { headers: { Authorization: `Bearer ${key}` }, cache: "no-store" }
    );
    if (!res.ok) return null;
    const data = (await res.json()) as {
      found?: boolean;
      user?: { email: string; scope: string; role: string };
    };
    const resolved: DashboardClient | null =
      data.found && data.user?.scope
        ? {
            scope: data.user.scope,
            key,
            role: normalizeRole(data.user.role, "viewer"),
          }
        : null;
    remoteUserCache.set(norm, { client: resolved, fetchedAt: Date.now() });
    return resolved;
  } catch {
    return null;
  }
}

export async function fetchRemoteEncryptionMap(): Promise<Record<string, UnwrappedAppEncryption>> {
  if (remoteEncCache && Date.now() - remoteEncCache.fetchedAt < 60_000) {
    return remoteEncCache.map;
  }
  const key = ownerKey();
  if (!key) return {};

  try {
    const res = await fetch(`${MONOLITH_API_URL}/api/v1/admin/apps/encryption`, {
      headers: { Authorization: `Bearer ${key}` },
      cache: "no-store",
    });
    if (!res.ok) return {};
    const data = (await res.json()) as {
      encryption?: Record<
        string,
        {
          hkdfSalt?: string;
          hkdfInfo?: string;
          wrappedKeys?: Array<{ id: string; label: string; wrappedSecret: string }>;
        }
      >;
    };
    const out: Record<string, UnwrappedAppEncryption> = {};
    for (const [appId, cfg] of Object.entries(data.encryption ?? {})) {
      const keys: Array<{ label: string; secret: string }> = [];
      for (const wk of cfg.wrappedKeys ?? []) {
        const plain = unwrapSecret(wk.wrappedSecret);
        if (plain) keys.push({ label: wk.label, secret: plain });
      }
      if (keys.length) {
        out[appId.toLowerCase()] = {
          hkdfSalt: cfg.hkdfSalt?.trim() || "continuum-home-salt-v2",
          hkdfInfo: cfg.hkdfInfo?.trim() || "continuum-home-at-rest-aes256gcm-v2",
          keys,
        };
      }
    }
    remoteEncCache = { map: out, fetchedAt: Date.now() };
    return out;
  } catch {
    return {};
  }
}

export function listEnvClients(): Record<string, DashboardClient> {
  cache ??= parse();
  return { ...cache };
}
