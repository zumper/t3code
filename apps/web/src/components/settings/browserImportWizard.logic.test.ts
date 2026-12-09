import { describe, expect, it } from "vite-plus/test";
import type { BrowserImportSource } from "@t3tools/contracts/browserImport";

import { cookieImportChoices, refreshedSourceProfileDirectory } from "./browserImportWizard.logic";

const source = (over: Partial<BrowserImportSource> = {}): BrowserImportSource => ({
  id: "helium",
  name: "Helium",
  profiles: [{ directory: "Default", name: "You" }],
  ...over,
});

describe("refreshedSourceProfileDirectory", () => {
  const refreshed = source({
    profiles: [
      { directory: "Default", name: "Personal" },
      { directory: "Profile 2", name: "Work" },
    ],
  });

  it("preserves a selected non-first profile after the browser quits", () => {
    expect(refreshedSourceProfileDirectory("Profile 2", refreshed)).toBe("Profile 2");
  });
});

describe("cookieImportChoices", () => {
  it("offers one choice per profile and keeps a blocked browser to explain why", () => {
    const choices = cookieImportChoices([
      source({
        profiles: [
          { directory: "Default", name: "Personal" },
          { directory: "Profile 2", name: "Work" },
        ],
      }),
      source({ id: "chrome", name: "Chrome", profiles: [], unavailable: "browserRunning" }),
      source({ id: "edge", name: "Edge", profiles: [], unavailable: "notInstalled" }),
    ]);

    expect(
      choices.map(({ key, label, sourceProfileDirectory }) => [key, label, sourceProfileDirectory]),
    ).toEqual([
      ["helium:Default", "Helium · Personal", "Default"],
      ["helium:Profile 2", "Helium · Work", "Profile 2"],
      ["chrome", "Chrome", undefined],
    ]);
  });
});
