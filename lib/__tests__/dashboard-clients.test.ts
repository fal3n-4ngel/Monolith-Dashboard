import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

describe("clientForEmail", () => {
  const savedEnv = { ...process.env };

  beforeEach(() => {
    vi.resetModules();
    delete process.env.DASHBOARD_CLIENTS;
    delete process.env.ALLOWED_EMAIL;
    delete process.env.MONOLITH_API_KEY;
    delete process.env.CONTINUUM_BEARER_TOKEN;
    delete process.env.CONTINUUM_API_KEY;
    delete process.env.API_KEY;
  });

  afterEach(() => {
    process.env = { ...savedEnv };
  });

  it("returns null for empty email or unconfigured client", async () => {
    const { clientForEmail } = await import("@/lib/dashboard-clients");
    expect(clientForEmail(null)).toBeNull();
    expect(clientForEmail("")).toBeNull();
    expect(clientForEmail("unknown@example.com")).toBeNull();
  });

  it("parses DASHBOARD_CLIENTS and falls back to ALLOWED_EMAIL owner", async () => {
    process.env.DASHBOARD_CLIENTS = JSON.stringify({
      "Scoped@Example.com": { scope: "continuum-home", key: "scoped-key" },
    });
    process.env.ALLOWED_EMAIL = "Owner@Example.com";
    process.env.MONOLITH_API_KEY = "owner-key";

    const { clientForEmail } = await import("@/lib/dashboard-clients");

    expect(clientForEmail("scoped@example.com")).toEqual({
      scope: "continuum-home",
      key: "scoped-key",
    });
    expect(clientForEmail(" owner@example.com ")).toEqual({
      scope: "all",
      key: "owner-key",
    });
    expect(clientForEmail("other@example.com")).toBeNull();
  });

  it("throws when DASHBOARD_CLIENTS is invalid JSON", async () => {
    process.env.DASHBOARD_CLIENTS = "{not-json";
    const { clientForEmail } = await import("@/lib/dashboard-clients");
    expect(() => clientForEmail("a@b.com")).toThrow("DASHBOARD_CLIENTS is not valid JSON");
  });
});
