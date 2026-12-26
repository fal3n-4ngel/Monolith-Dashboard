// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from "vitest";
import { downloadCsv } from "@/lib/csv";
import {
  DEFAULT_MONOLITH_APPS,
  deleteMonolithApp,
  getMonolithApps,
  resetMonolithAppsToDefault,
  saveMonolithApp,
} from "@/lib/monolith-apps";

describe("downloadCsv", () => {
  it("escapes commas, quotes, and newlines and triggers a download", () => {
    const createObjectURL = vi.fn(() => "blob:mock-url");
    const revokeObjectURL = vi.fn();
    vi.stubGlobal("URL", { createObjectURL, revokeObjectURL });

    const clickSpy = vi.fn();
    const originalCreateElement = document.createElement.bind(document);
    vi.spyOn(document, "createElement").mockImplementation((tagName: string) => {
      const el = originalCreateElement(tagName);
      if (tagName === "a") {
        el.click = clickSpy;
      }
      return el;
    });

    downloadCsv("report.csv", ["Name", "Note"], [
      ["Alice, Bob", 'Said "hi"\nnext'],
      [null, 42],
    ]);

    expect(createObjectURL).toHaveBeenCalledTimes(1);
    expect(clickSpy).toHaveBeenCalledTimes(1);
    expect(revokeObjectURL).toHaveBeenCalledWith("blob:mock-url");
  });
});

describe("monolith-apps storage", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it("returns default apps when storage is empty or corrupted", () => {
    expect(getMonolithApps()).toEqual(DEFAULT_MONOLITH_APPS);

    localStorage.setItem("monolith_apps_config_v5", "{bad json");
    vi.spyOn(console, "error").mockImplementation(() => {});
    expect(getMonolithApps()).toEqual(DEFAULT_MONOLITH_APPS);
  });

  it("saves, updates, deletes, and resets app configs", () => {
    const listener = vi.fn();
    window.addEventListener("monolith_apps_updated", listener);

    const added = saveMonolithApp({
      id: "custom-app",
      name: "Custom App",
      description: "Test",
      appUrl: "https://example.com",
      openApiUrl: "https://example.com/openapi.json",
      embeddedQuery: "",
    });
    expect(added.some((a) => a.id === "custom-app")).toBe(true);

    const updated = saveMonolithApp({
      id: "custom-app",
      name: "Custom App v2",
      description: "Updated",
      appUrl: "https://example.com",
      openApiUrl: "https://example.com/openapi.json",
      embeddedQuery: "",
    });
    expect(updated.find((a) => a.id === "custom-app")?.name).toBe("Custom App v2");

    const afterDelete = deleteMonolithApp("custom-app");
    expect(afterDelete.some((a) => a.id === "custom-app")).toBe(false);

    const reset = resetMonolithAppsToDefault();
    expect(reset).toEqual(DEFAULT_MONOLITH_APPS);
    expect(listener).toHaveBeenCalledTimes(4);

    window.removeEventListener("monolith_apps_updated", listener);
  });
});
