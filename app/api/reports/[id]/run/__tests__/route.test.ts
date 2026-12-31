import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const authMock = vi.fn();
const clientForEmailMock = vi.fn();
const postbackMock = vi.fn();

vi.mock("next/server", () => ({
  after: vi.fn((fn: () => unknown) => fn()),
}));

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

vi.mock("@/lib/postback", () => ({
  postback: (event: unknown) => postbackMock(event),
}));

import { POST } from "@/app/api/reports/[id]/run/route";

describe("POST /api/reports/[id]/run", () => {
  beforeEach(() => {
    authMock.mockReset();
    clientForEmailMock.mockReset();
    postbackMock.mockReset();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("returns 401 when unauthenticated", async () => {
    authMock.mockResolvedValue(null);
    clientForEmailMock.mockReturnValue(null);

    const res = await POST(new Request("https://monolith.local/api/reports/audit-log/run", { method: "POST" }), {
      params: Promise.resolve({ id: "audit-log" }),
    });
    expect(res.status).toBe(401);
  });

  it("pins callerApp for scoped clients and emits REPORT_RUN postback", async () => {
    authMock.mockResolvedValue({ user: { email: "scoped@example.com" } });
    clientForEmailMock.mockReturnValue({ scope: "continuum-home", key: "scoped-key", role: "elevated_viewer" });

    const fetchMock = vi.fn().mockImplementation(async (url: string) => {
      if (String(url).endsWith("/api/v1/reports")) {
        return new Response(
          JSON.stringify({ reports: [{ id: "audit-log", needsCallerApp: true }] }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      }
      return new Response("col1\nval1\nval2\n", {
        status: 200,
        headers: {
          "Content-Type": "text/csv",
          "Content-Disposition": 'attachment; filename="audit.csv"',
          "X-Report-Truncated": "false",
        },
      });
    });
    vi.stubGlobal("fetch", fetchMock);

    const req = new Request("https://monolith.local/api/reports/audit-log/run", {
      method: "POST",
      body: JSON.stringify({ callerApp: "spoofed-app", from: "2026-01-01" }),
    });

    const res = await POST(req, { params: Promise.resolve({ id: "audit-log" }) });
    expect(res.status).toBe(200);
    expect(res.headers.get("Content-Type")).toBe("text/csv");

    const runCall = fetchMock.mock.calls.find(([u]) => String(u).includes("/run")) as [string, RequestInit];
    expect(JSON.parse(runCall[1].body as string)).toEqual({
      callerApp: "continuum-home",
      from: "2026-01-01",
    });

    expect(postbackMock).toHaveBeenCalledWith(
      expect.objectContaining({
        eventType: "REPORT_RUN",
        email: "scoped@example.com",
        entityId: "audit-log",
        itemCount: 2,
      })
    );
  });

  it("returns 502 when upstream fetch fails", async () => {
    authMock.mockResolvedValue({ user: { email: "owner@example.com" } });
    clientForEmailMock.mockReturnValue({ scope: "all", key: "owner-key", role: "admin" });
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("down")));

    const res = await POST(new Request("https://monolith.local/api/reports/audit-log/run", { method: "POST" }), {
      params: Promise.resolve({ id: "audit-log" }),
    });
    expect(res.status).toBe(502);
  });
});
