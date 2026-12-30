import { describe, expect, it } from "vitest";
import { buildAtlas, possible } from "../src/core/atlas";
import { newProject, validateProject, type ProjectFile } from "../src/core/project";
import { insights, looked, story } from "../src/core/story";
import { anonymous, everythingCsv, mapDrawio, mapSvg } from "../src/ui/mapexport";
// @ts-expect-error plain JavaScript, shared with the browser tests
import { office } from "./e2e/office.mjs";

const project = (): ProjectFile => validateProject((office() as { projects?: unknown[] }).projects?.[0] ?? office());

describe("timeline and analysis", () => {
  const p = project(), a = buildAtlas(p);
  it("tells what happened, newest first", () => {
    const s = story(p, a, () => [], () => undefined, possible(p, a));
    expect(s.length).toBeGreaterThan(3);
    expect(s.map((x) => x.at)).toEqual(s.map((x) => x.at).sort((x, y) => y - x));
    expect(new Set(s.map((x) => x.id)).size).toBe(s.length);
    expect(s.some((x) => x.kind === "bad")).toBe(true);
  });
  it("names the weakest spot, and says what nobody looked at", () => {
    const i = insights(p, a);
    expect(i[0].id.startsWith("i:weak:")).toBe(true);
    expect(new Set(i.map((x) => x.id)).size).toBe(i.length);
    const l = looked(p, a);
    expect(l.find((x) => x.by === "Find devices")?.ok).toBe(true);
    const empty = newProject();
    expect(looked(empty, buildAtlas(empty)).every((x) => !x.ok)).toBe(true);
  });
});

describe("the map as a file", () => {
  const p = project(), secret = /10\.20\.0\.\d|Priya|Birchwood|birchwood/;
  it("hides addresses and names when asked, in every format", async () => {
    expect(JSON.stringify(anonymous(buildAtlas(p)).items.map((n) => [n.name, n.ip, n.sub]))).not.toMatch(secret);
    expect(everythingCsv(p)).toMatch(secret);
    expect(everythingCsv(p, true)).not.toMatch(secret);
    expect(mapDrawio(p)).toMatch(secret);
    expect(mapDrawio(p, { hide: true })).not.toMatch(secret);
    const plain = await mapSvg(p), hidden = await mapSvg(p, { hide: true });
    expect(plain.svg).toMatch(secret);
    expect(hidden.svg).not.toMatch(secret);
  });
  it("keeps a cell from running as a formula in a spreadsheet", () => {
    const q = project();
    q.devices![0].label = "=1+1";
    expect(everythingCsv(q)).not.toMatch(/(^|,)"?=1\+1/m);
  });
});
