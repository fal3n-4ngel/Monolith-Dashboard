import { describe, expect, it, vi } from "vitest";

const checkRateLimitMock = vi.fn();
const resolveClientKeyMock = vi.fn();

vi.mock("@/lib/mcp/rate-limit", () => ({
  checkMcpRateLimit: (key: string) => checkRateLimitMock(key),
  resolveMcpClientKey: (req: Request) => resolveClientKeyMock(req),
}));

vi.mock("mcp-handler", () => ({
  createMcpHandler: () => vi.fn(async () => new Response(JSON.stringify({ ok: true }), { status: 200 })),
  withMcpAuth: (handler: (req: Request) => Promise<Response>) => handler,
}));

import { GET, POST } from "@/app/api/mcp/route";

describe("/api/mcp route rate limiting", () => {
  it("returns 429 with Retry-After when rate limit is exceeded", async () => {
    resolveClientKeyMock.mockReturnValue("ip:1.2.3.4");
    checkRateLimitMock.mockReturnValue({ allowed: false, retryAfterSeconds: 42 });

    const res = await POST(new Request("https://monolith.local/api/mcp", { method: "POST" }));
    expect(res.status).toBe(429);
    expect(res.headers.get("Retry-After")).toBe("42");
    expect(await res.json()).toMatchObject({ error: "rate_limited" });
  });

  it("delegates to MCP handler when rate limit allows", async () => {
    resolveClientKeyMock.mockReturnValue("key:abc");
    checkRateLimitMock.mockReturnValue({ allowed: true, retryAfterSeconds: 60 });

    const res = await GET(new Request("https://monolith.local/api/mcp", { method: "GET" }));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true });
  });
});
