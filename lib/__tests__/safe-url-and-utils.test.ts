import { describe, expect, it } from "vitest";
import { friendlyAuthErrorMessage, POPUP_FALLBACK_CODES } from "@/lib/auth-errors";
import { isSafeImageUrl } from "@/lib/safe-url";
import { getSubLogoUrl } from "@/lib/subscription-logos";

describe("isSafeImageUrl", () => {
  it("allows http and https URLs and rejects unsafe or invalid URLs", () => {
    expect(isSafeImageUrl("https://example.com/avatar.png")).toBe(true);
    expect(isSafeImageUrl("http://localhost:3000/img.jpg")).toBe(true);
    expect(isSafeImageUrl("javascript:alert(1)")).toBe(false);
    expect(isSafeImageUrl("data:image/png;base64,abc")).toBe(false);
    expect(isSafeImageUrl("not-a-url")).toBe(false);
    expect(isSafeImageUrl(null)).toBe(false);
    expect(isSafeImageUrl(undefined)).toBe(false);
  });
});

describe("getSubLogoUrl", () => {
  it("maps known subscription names to clearbit domains", () => {
    expect(getSubLogoUrl("Netflix Premium")).toBe("https://logo.clearbit.com/netflix.com");
    expect(getSubLogoUrl("ChatGPT Plus")).toBe("https://logo.clearbit.com/openai.com");
    expect(getSubLogoUrl("Apple Music")).toBe("https://logo.clearbit.com/music.apple.com");
    expect(getSubLogoUrl("Unknown Local Gym")).toBeNull();
  });
});

describe("auth-errors", () => {
  it("returns friendly messages for known Firebase error codes", () => {
    expect(friendlyAuthErrorMessage({ code: "auth/popup-blocked" })).toContain("blocked the sign-in popup");
    expect(friendlyAuthErrorMessage({ code: "auth/network-request-failed" })).toContain("failed to reach Google");
    expect(friendlyAuthErrorMessage({ code: "auth/popup-closed-by-user" })).toContain("closed before it finished");
    expect(friendlyAuthErrorMessage({ code: "auth/unauthorized-domain" })).toContain("Authorized domains");
    expect(friendlyAuthErrorMessage({ code: "auth/unknown", message: "Custom error" })).toBe("Custom error");
    expect(friendlyAuthErrorMessage({})).toBe("Sign-in failed. Please try again.");
  });

  it("includes expected popup fallback codes", () => {
    expect(POPUP_FALLBACK_CODES.has("auth/popup-blocked")).toBe(true);
    expect(POPUP_FALLBACK_CODES.has("auth/network-request-failed")).toBe(true);
    expect(POPUP_FALLBACK_CODES.has("auth/unauthorized-domain")).toBe(false);
  });
});
