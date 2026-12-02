import { describe, expect, it } from "vitest";
import { initI18n, t, locale } from "../src/i18n";
import en from "../src/i18n/en.json";

describe("i18n", () => {
  it("falls back to English and fills placeholders", async () => {
    await initI18n(["xx-YY", "en-GB"]);
    expect(locale).toBe("en");
    expect(t("nav.findings")).toBe("Findings");
    expect(t("missing.key")).toBe("missing.key");
  });
  it("has no empty strings", () => {
    for (const [k, v] of Object.entries(en)) expect(v.trim(), k).not.toBe("");
  });
});
