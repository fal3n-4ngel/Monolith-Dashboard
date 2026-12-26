import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const authMock = vi.fn();
const clientForEmailMock = vi.fn();

vi.mock("@/lib/nextauth", () => ({
  auth: () => authMock(),
}));

vi.mock("@/lib/dashboard-clients", () => ({
  clientForEmail: (email: string | null | undefined) => clientForEmailMock(email),
}));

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
    clientForEmailMock.mockReturnValue({ scope: "continuum-home", key: "scoped-key" });
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(new Response(JSON.stringify({ reports: [{ id: "audit-log" }] }), { status: 200 }))
    );

    const res = await GET();
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({
      reports: [{ id: "audit-log" }],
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
