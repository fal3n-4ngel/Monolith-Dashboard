import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { McpServer } from "@modelcontextprotocol/server";

vi.mock("next/server", () => ({
  after: vi.fn((fn: () => unknown) => fn()),
}));

import { getAllowedMcpUsers, verifyMcpToken } from "@/lib/mcp/auth";
import { withToolErrors } from "@/lib/mcp/format";
import { checkMcpRateLimit, resolveMcpClientKey } from "@/lib/mcp/rate-limit";

describe("MCP auth", () => {
  const savedEnv = { ...process.env };

  beforeEach(() => {
    delete process.env.MCP_USERS;
    delete process.env.ALLOWED_MCP_USERS;
    delete process.env.MCP_API_KEY;
    delete process.env.ALLOWED_EMAIL;
  });

  afterEach(() => {
    process.env = { ...savedEnv };
  });

  it("parses JSON array, JSON object, CSV, and MCP_API_KEY fallback", async () => {
    process.env.MCP_USERS = JSON.stringify([
      { id: "u1", name: "alice@example.com", key: "alice-key", role: "user" },
      "raw-key",
    ]);
    process.env.MCP_API_KEY = "owner-secret";
    process.env.ALLOWED_EMAIL = "owner@example.com";

    const users = getAllowedMcpUsers();
    expect(users).toHaveLength(3);
    expect(users[0]).toMatchObject({ id: "owner@example.com", role: "admin", key: "owner-secret" });

    const req = new Request("https://example.com/api/mcp");
    const adminInfo = await verifyMcpToken(req, "owner-secret");
    expect(adminInfo?.scopes).toEqual(["read", "write", "admin"]);

    const userInfo = await verifyMcpToken(req, "alice-key");
    expect(userInfo?.scopes).toEqual(["read"]);
    expect(userInfo?.clientId).toBe("alice@example.com");

    expect(await verifyMcpToken(req, "wrong-key")).toBeUndefined();
    expect(await verifyMcpToken(req, undefined)).toBeUndefined();

    process.env.MCP_USERS = "bob@example.com:bob-key, carol-key";
    delete process.env.MCP_API_KEY;
    const csvUsers = getAllowedMcpUsers();
    expect(csvUsers).toHaveLength(2);
    expect(csvUsers[0]).toMatchObject({ id: "bob@example.com", key: "bob-key" });
    expect(csvUsers[1]).toMatchObject({ id: "user_2", key: "carol-key" });
  });
});

describe("MCP format", () => {
  it("wraps successful results and caught errors in CallToolResult", async () => {
    const okHandler = withToolErrors(async (x: number) => ({ doubled: x * 2 }));
    const okRes = await okHandler(5);
    expect(okRes.isError).toBeUndefined();
    expect(JSON.parse((okRes.content[0] as { text: string }).text)).toEqual({ doubled: 10 });

    const errHandler = withToolErrors(async () => {
      throw new Error("boom");
    });
    const errRes = await errHandler();
    expect(errRes.isError).toBe(true);
    expect((errRes.content[0] as { text: string }).text).toBe("Error: boom");
  });
});

describe("MCP rate-limit", () => {
  it("resolves client key by bearer token fingerprint or IP", () => {
    const reqBearer = new Request("https://example.com/api/mcp", {
      headers: { Authorization: "Bearer my-token", "x-forwarded-for": "1.2.3.4" },
    });
    const reqIp = new Request("https://example.com/api/mcp", {
      headers: { "x-forwarded-for": "5.6.7.8, 9.10.11.12" },
    });

    expect(resolveMcpClientKey(reqBearer)).toMatch(/^key:/);
    expect(resolveMcpClientKey(reqIp)).toBe("ip:5.6.7.8");
  });

  it("allows requests within limit and blocks once exceeded", () => {
    const key = `ip:test-${Date.now()}`;
    for (let i = 0; i < 60; i++) {
      expect(checkMcpRateLimit(key).allowed).toBe(true);
    }
    const blocked = checkMcpRateLimit(key);
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterSeconds).toBeGreaterThanOrEqual(1);
  });
});

describe("MCP audit tools", () => {
  const savedEnv = { ...process.env };

  beforeEach(() => {
    vi.resetModules();
    process.env.MONOLITH_API_KEY = "owner-monolith-key";
    process.env.DASHBOARD_CLIENTS = JSON.stringify({
      "scoped@example.com": { scope: "continuum-home", key: "scoped-key" },
    });
  });

  afterEach(() => {
    process.env = { ...savedEnv };
    vi.unstubAllGlobals();
  });

  it("registers all 4 tools and enforces scoped vs admin access", async () => {
    const { registerAuditTools } = await import("@/lib/mcp/tools/audit");
    const tools = new Map<string, (args: Record<string, unknown>, extra?: unknown) => Promise<unknown>>();
    const mockServer = {
      registerTool: vi.fn((name: string, _meta: unknown, handler: (args: Record<string, unknown>, extra?: unknown) => Promise<unknown>) => {
        tools.set(name, handler);
      }),
    } as unknown as McpServer;

    registerAuditTools(mockServer);
    expect(Array.from(tools.keys())).toEqual([
      "query_user_activity",
      "query_domain_events",
      "get_bigquery_schema",
      "get_system_health",
    ]);

    const schemaResult = (await tools.get("get_bigquery_schema")!({})) as {
      content: Array<{ text: string }>;
    };
    const schemaJson = JSON.parse(schemaResult.content[0].text);
    expect(schemaJson.dataset).toBe("portfolio-api-505006:events");
    expect(schemaJson.schemaColumns).toHaveLength(10);

    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ scope: "continuum-home", count: 0, results: [] }), { status: 200 })
    );
    vi.stubGlobal("fetch", fetchMock);

    // Scoped user cannot override sourceApp
    await tools.get("query_user_activity")!(
      { sourceApp: "other-app", limit: 10 },
      { authInfo: { clientId: "scoped@example.com", extra: { role: "user" } } }
    );
    const auditCall = fetchMock.mock.calls.find(([url]) => String(url).includes("/api/v1/audit/logs"));
    expect(auditCall).toBeDefined();
    const calledUrl = new URL(auditCall![0] as string);
    expect(calledUrl.searchParams.get("sourceApp")).toBe("continuum-home");

    // Health tool reports UP when actuator responds 200
    const healthRes = (await tools.get("get_system_health")!({})) as { content: Array<{ text: string }> };
    expect(JSON.parse(healthRes.content[0].text).status).toBe("UP");
  });
});
