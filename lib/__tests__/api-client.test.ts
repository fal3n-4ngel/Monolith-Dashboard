// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { fetchApi, prefetchDashboardData } from "@/lib/api-client";

describe("api-client", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("caches GET responses in browser and bypasses cache with no-store", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({ ok: 1 }), { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ ok: 2 }), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);

    const first = await fetchApi<{ ok: number }>("/api/test-cache");
    const second = await fetchApi<{ ok: number }>("/api/test-cache");
    expect(first).toEqual({ ok: 1 });
    expect(second).toEqual({ ok: 1 });
    expect(fetchMock).toHaveBeenCalledTimes(1);

    const fresh = await fetchApi<{ ok: number }>("/api/test-cache", { cache: "no-store" });
    expect(fresh).toEqual({ ok: 2 });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("throws formatted error when response is not ok", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(new Response("Forbidden", { status: 403, statusText: "Forbidden" }))
    );

    await expect(fetchApi("/api/fail-endpoint")).rejects.toThrow("API Error [403]: Forbidden");
  });

  it("prefetches dashboard endpoints without rejecting if one fails", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({ runs: [] }), { status: 200 }))
      .mockResolvedValueOnce(new Response("Unauthorized", { status: 401 }));
    vi.stubGlobal("fetch", fetchMock);

    await expect(prefetchDashboardData()).resolves.toBeUndefined();
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});
