import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { postback } from "@/lib/postback";

describe("postback", () => {
  const savedEnv = { ...process.env };

  beforeEach(() => {
    process.env.MONOLITH_API_KEY = "test-bearer-key";
  });

  afterEach(() => {
    process.env = { ...savedEnv };
    vi.unstubAllGlobals();
  });

  it("does nothing when API key or email is missing", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    await postback({ eventType: "REPORT_RUN", email: "" });
    expect(fetchMock).not.toHaveBeenCalled();

    delete process.env.MONOLITH_API_KEY;
    await postback({ eventType: "REPORT_RUN", email: "user@example.com" });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("posts formatted domain event with bearer token", async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response("{}", { status: 202 }));
    vi.stubGlobal("fetch", fetchMock);

    await postback({
      eventType: "REPORT_RUN",
      email: "user@example.com",
      entityId: "audit-log",
      itemCount: 3,
      payload: { report: "audit-log" },
    });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toMatch(/\/api\/v1\/events\/postback$/);
    expect(init.method).toBe("POST");
    expect((init.headers as Record<string, string>).Authorization).toBe("Bearer test-bearer-key");
    const parsed = JSON.parse(init.body as string);
    expect(parsed).toMatchObject({
      sourceApp: "monolith-dashboard",
      eventType: "REPORT_RUN",
      userId: "user@example.com",
      entityId: "audit-log",
      itemCount: 3,
      payload: {
        userEmail: "user@example.com",
        report: "audit-log",
      },
    });
  });

  it("never throws when fetch rejects", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("offline")));
    await expect(postback({ eventType: "MCP_QUERY", email: "user@example.com" })).resolves.toBeUndefined();
  });
});
