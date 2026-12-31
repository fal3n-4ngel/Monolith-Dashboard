import fs from "node:fs";
import path from "node:path";
import { unwrapSecret } from "@/lib/envelope-crypto";

// Maps a signed-in Google identity to what it may see in the workspace.
//
// DASHBOARD_CLIENTS is JSON: { "<email>": { "scope": "all" | "<sourceApp>", "key": "<monolith bearer>", "role"?: "admin" | "elevated_viewer" | "viewer" } }.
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

export interface WrappedAppKey {
  id: string;
  label: string;
  wrappedSecret: string;
  createdAt: string;
}

export interface AppEncryptionConfig {
  hkdfSalt?: string;
  hkdfInfo?: string;
  wrappedKeys: WrappedAppKey[];
}

export interface ManagedApp {
  id: string;
  name: string;
  description?: string;
  encryption?: AppEncryptionConfig;
}

export interface AppAccessStore {
  apps: ManagedApp[];
  users: Record<string, { scope: string; role: WorkspaceRole; key?: string }>;
}

const DEFAULT_APPS: ManagedApp[] = [
  { id: "continuum-home", name: "Continuum Home", description: "Personal finance, investments & watchlist" },
  { id: "monolith-dashboard", name: "Monolith Dashboard", description: "Workspace telemetry & MCP queries" },
  { id: "chayakudikanpooyalo", name: "Chayakudikanpooyalo", description: "Connected client application" },
];

const STORE_PATH = path.join(process.cwd(), "data", "app-access.json");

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

export function readAppAccessStore(): AppAccessStore {
  try {
    if (fs.existsSync(STORE_PATH)) {
      const parsed = JSON.parse(fs.readFileSync(STORE_PATH, "utf8")) as Partial<AppAccessStore>;
      return {
        apps: Array.isArray(parsed.apps) && parsed.apps.length ? parsed.apps : [...DEFAULT_APPS],
        users: parsed.users && typeof parsed.users === "object" ? parsed.users : {},
      };
    }
  } catch {
    // ignore corrupt or unreadable local store
  }
  return { apps: [...DEFAULT_APPS], users: {} };
}

export function writeAppAccessStore(store: AppAccessStore): "file" | "memory" {
  try {
    fs.mkdirSync(path.dirname(STORE_PATH), { recursive: true });
    fs.writeFileSync(STORE_PATH, JSON.stringify(store, null, 2), "utf8");
    invalidateClientCache();
    return "file";
  } catch {
    invalidateClientCache();
    return "memory";
  }
}

export function getUnwrappedAppEncryption(appId: string): {
  hkdfSalt: string;
  hkdfInfo: string;
  keys: Array<{ label: string; secret: string }>;
} | null {
  const store = readAppAccessStore();
  const app = store.apps.find((a) => a.id.toLowerCase() === appId.trim().toLowerCase());
  if (!app?.encryption?.wrappedKeys?.length) return null;

  const keys: Array<{ label: string; secret: string }> = [];
  for (const wk of app.encryption.wrappedKeys) {
    const plain = unwrapSecret(wk.wrappedSecret);
    if (plain) keys.push({ label: wk.label, secret: plain });
  }
  if (!keys.length) return null;

  return {
    hkdfSalt: app.encryption.hkdfSalt?.trim() || "continuum-home-salt-v2",
    hkdfInfo: app.encryption.hkdfInfo?.trim() || "continuum-home-at-rest-aes256gcm-v2",
    keys,
  };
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

  // Merge locally managed users from data/app-access.json if present
  const store = readAppAccessStore();
  const fallbackKey = ownerKey();
  for (const [email, entry] of Object.entries(store.users)) {
    const normEmail = email.trim().toLowerCase();
    const scope = String(entry?.scope ?? "").trim();
    const key = String(entry?.key ?? "").trim() || fallbackKey;
    if (normEmail && scope && key) {
      out[normEmail] = {
        scope,
        key,
        role: normalizeRole(entry?.role, scope === "all" ? "admin" : "viewer"),
      };
    }
  }

  const owner = process.env.ALLOWED_EMAIL?.trim().toLowerCase();
  const key = fallbackKey;
  if (owner && key && !out[owner]) {
    out[owner] = { scope: "all", key };
  }

  return out;
}

let cache: Record<string, DashboardClient> | null = null;

export function invalidateClientCache(): void {
  cache = null;
}

export function clientForEmail(email?: string | null): DashboardClient | null {
  if (!email) return null;
  cache ??= parse();
  return cache[email.trim().toLowerCase()] ?? null;
}

export function listAllClients(): Record<string, DashboardClient> {
  cache ??= parse();
  return { ...cache };
}
