import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const authMock = vi.fn();
const clientForEmailMock = vi.fn();

vi.mock("@/lib/nextauth", () => ({
  auth: () => authMock(),
}));

vi.mock("@/lib/dashboard-clients", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/dashboard-clients")>();
  return {
    ...actual,
    clientForEmail: (email: string | null | undefined) => clientForEmailMock(email),
    resolveClientForEmail: async (email: string | null | undefined) => clientForEmailMock(email),
    fetchRemoteEncryptionMap: async () => ({}),
  };
});

import { GET } from "@/app/api/audit/logs/route";

describe("GET /api/audit/logs", () => {
  beforeEach(() => {
    authMock.mockReset();
    clientForEmailMock.mockReset();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("returns 401 when unauthenticated or client is not provisioned", async () => {
    authMock.mockResolvedValue(null);
    clientForEmailMock.mockReturnValue(null);

    const res = await GET(new Request("https://monolith.local/api/audit/logs"));
    expect(res.status).toBe(401);
    expect(await res.json()).toEqual({ error: "unauthorized" });
  });

  it("returns 500 when client has no key", async () => {
    authMock.mockResolvedValue({ user: { email: "owner@example.com" } });
    clientForEmailMock.mockReturnValue({ scope: "all", key: "" });

    const res = await GET(new Request("https://monolith.local/api/audit/logs"));
    expect(res.status).toBe(500);
    expect(await res.json()).toMatchObject({ error: "server_misconfigured" });
  });

  it("returns 502 when upstream fetch fails", async () => {
    authMock.mockResolvedValue({ user: { email: "owner@example.com" } });
    clientForEmailMock.mockReturnValue({ scope: "all", key: "k1" });
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("ECONNREFUSED")));

    const res = await GET(new Request("https://monolith.local/api/audit/logs"));
    expect(res.status).toBe(502);
    expect(await res.json()).toMatchObject({ error: "upstream_unreachable" });
  });

  it("pins sourceApp for scoped clients and forwards allowed query params", async () => {
    authMock.mockResolvedValue({ user: { email: "scoped@example.com" } });
    clientForEmailMock.mockReturnValue({ scope: "continuum-home", key: "scoped-key" });

    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ results: [{ id: "1", payload: { ok: true } }] }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      })
    );
    vi.stubGlobal("fetch", fetchMock);

    const res = await GET(
      new Request("https://monolith.local/api/audit/logs?sourceApp=other-app&domain=expenses&limit=20")
    );
    expect(res.status).toBe(200);
    expect(res.headers.get("Cache-Control")).toContain("no-store");

    const [upstreamUrl, init] = fetchMock.mock.calls[0] as [URL, RequestInit];
    expect(upstreamUrl.searchParams.get("sourceApp")).toBe("continuum-home");
    expect(upstreamUrl.searchParams.get("domain")).toBe("expenses");
    expect(upstreamUrl.searchParams.get("limit")).toBe("20");
    expect((init.headers as Record<string, string>).Authorization).toBe("Bearer scoped-key");
  });

  it("sets short private Cache-Control on unfiltered default load", async () => {
    authMock.mockResolvedValue({ user: { email: "owner@example.com" } });
    clientForEmailMock.mockReturnValue({ scope: "all", key: "owner-key" });

    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(new Response(JSON.stringify({ results: [] }), { status: 200 }))
    );

    const res = await GET(new Request("https://monolith.local/api/audit/logs?limit=50"));
    expect(res.status).toBe(200);
    expect(res.headers.get("Cache-Control")).toBe("private, max-age=15, stale-while-revalidate=30");
  });
});
