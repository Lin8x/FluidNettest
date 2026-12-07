import { describe, expect, it } from "vitest";
import { pairLink, parsePairLink, qrPath } from "../src/core/pairlink";

describe("pairing links", () => {
  it("round-trips and refuses anything else", () => {
    const l = pairLink({ server: "https://lab.home.arpa:8443", code: "K7QM-4XRT" });
    expect(l).toBe("fluidnettest://pair?u=https%3A%2F%2Flab.home.arpa%3A8443&c=K7QM-4XRT");
    expect(parsePairLink(l)).toEqual({ server: "https://lab.home.arpa:8443", code: "K7QM-4XRT" });
    expect(parsePairLink("fluidnettest://pair?u=https%3A%2F%2Fx.example%2F&c=k7qm4xrt")).toEqual({ server: "https://x.example", code: "K7QM4XRT" });
    expect(parsePairLink("https://evil.example/?c=K7QM-4XRT")).toBeNull();
    expect(parsePairLink("fluidnettest://pair?u=javascript%3Aalert(1)&c=K7QM-4XRT")).toBeNull();
    expect(parsePairLink("fluidnettest://pair?u=https%3A%2F%2Fx.example&c=nope")).toBeNull();
  });

  it("draws a QR code", () => {
    const q = qrPath("fluidnettest://pair?u=https%3A%2F%2Flab.home.arpa&c=K7QM-4XRT");
    expect(q.size).toBeGreaterThanOrEqual(29);
    expect(q.d).toMatch(/^M\d+ \d+h1v1h-1z/);
  });
});
