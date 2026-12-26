import { afterEach, describe, expect, it, vi } from "vitest";
import { createPriceFetcher, fetchAssetPrice, getUsdToInrRate } from "@/lib/prices";

describe("prices utilities", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("rejects malformed AMFI scheme codes before calling fetch", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    const res = await fetchAssetPrice("mutual_fund", "Some Fund", 85, "../evil");
    expect(res).toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("fetches mutual fund NAV from mfapi.in", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify({ data: [{ nav: "170.00" }, { nav: "165.00" }] }), { status: 200 })
      )
    );

    const res = await fetchAssetPrice("mutual_fund", "Parag Parikh", 85, "122639");
    expect(res).toEqual({
      priceInr: 170,
      priceUsd: 2,
      previousCloseInr: 165,
      previousCloseUsd: 165 / 85,
    });
  });

  it("fetches crypto price from Binance 24hr ticker", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ lastPrice: "50000", prevClosePrice: "49000" }), { status: 200 })
    );
    vi.stubGlobal("fetch", fetchMock);

    const res = await fetchAssetPrice("crypto", "bitcoin", 84);
    expect(fetchMock).toHaveBeenCalledWith("https://api.binance.com/api/v3/ticker/24hr?symbol=BTCUSDT");
    expect(res).toEqual({
      priceInr: 50000 * 84,
      priceUsd: 50000,
      previousCloseInr: 49000 * 84,
      previousCloseUsd: 49000,
    });
  });

  it("fetches equity price from Yahoo Finance with alias mapping and currency handling", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          chart: {
            result: [{ meta: { regularMarketPrice: 2500, chartPreviousClose: 2450, currency: "INR" } }],
          },
        }),
        { status: 200 }
      )
    );
    vi.stubGlobal("fetch", fetchMock);

    const res = await fetchAssetPrice("equity", "reliance", 85);
    expect(fetchMock).toHaveBeenCalledWith("https://query1.finance.yahoo.com/v8/finance/chart/RELIANCE.NS");
    expect(res).toEqual({
      priceInr: 2500,
      priceUsd: 2500 / 85,
      previousCloseInr: 2450,
      previousCloseUsd: 2450 / 85,
    });
  });

  it("rejects invalid Yahoo tickers before fetching", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    const res = await fetchAssetPrice("equity", "invalid ticker with spaces!", 85);
    expect(res).toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("deduplicates concurrent identical lookups via createPriceFetcher", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ lastPrice: "3000", prevClosePrice: "2900" }), { status: 200 })
    );
    vi.stubGlobal("fetch", fetchMock);

    const fetcher = createPriceFetcher();
    const [a, b] = await Promise.all([fetcher("crypto", "ETH", 84), fetcher("crypto", " eth ", 84)]);

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(a).toEqual(b);
  });

  it("returns live USD/INR rate and falls back to 83.5 on error", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(new Response(JSON.stringify({ rates: { INR: 86.25 } }), { status: 200 }))
    );
    expect(await getUsdToInrRate()).toBe(86.25);

    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("network error")));
    expect(await getUsdToInrRate()).toBe(83.5);
  });
});
