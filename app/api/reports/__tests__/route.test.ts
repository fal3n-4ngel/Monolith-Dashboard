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
  };
});

import { GET } from "@/app/api/reports/route";

describe("GET /api/reports", () => {
  beforeEach(() => {
    authMock.mockReset();
    clientForEmailMock.mockReset();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("returns 401 when unauthorized", async () => {
    authMock.mockResolvedValue(null);
    clientForEmailMock.mockReturnValue(null);

    const res = await GET();
    expect(res.status).toBe(401);
  });

  it("returns 502 when upstream is unreachable", async () => {
    authMock.mockResolvedValue({ user: { email: "owner@example.com" } });
    clientForEmailMock.mockReturnValue({ scope: "all", key: "owner-key" });
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("timeout")));

    const res = await GET();
    expect(res.status).toBe(502);
  });

  it("injects client scope into successful report list response", async () => {
    authMock.mockResolvedValue({ user: { email: "scoped@example.com" } });
    clientForEmailMock.mockReturnValue({ scope: "continuum-home", key: "scoped-key", role: "elevated_viewer" });
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify({ reports: [{ id: "audit-log", needsCallerApp: true }] }), { status: 200 })
      )
    );

    const res = await GET();
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({
      apps: ["continuum-home"],
      reports: [{ id: "audit-log", needsCallerApp: true }],
      scope: "continuum-home",
    });
  });

  it("passes through upstream error status and body", async () => {
    authMock.mockResolvedValue({ user: { email: "owner@example.com" } });
    clientForEmailMock.mockReturnValue({ scope: "all", key: "owner-key" });
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(new Response(JSON.stringify({ error: "forbidden" }), { status: 403 }))
    );

    const res = await GET();
    expect(res.status).toBe(403);
    expect(await res.json()).toEqual({ error: "forbidden" });
  });
});
