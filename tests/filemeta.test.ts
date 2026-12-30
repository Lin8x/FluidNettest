import { describe, expect, it } from "vitest";
import { readFileDetails } from "../src/core/filemeta";

const bytes = (s: string) => Uint8Array.from(s, (c) => c.charCodeAt(0));
const facts = async (name: string, b: Uint8Array) => Object.fromEntries((await readFileDetails(name, b)).facts);

function tiff(entries: [number, number, number, number[]][], gps?: [number, number, number, number[]][]) {
  const out: number[] = [0x49, 0x49, 42, 0, 8, 0, 0, 0];
  const u16 = (n: number) => [n & 255, n >> 8], u32 = (n: number) => [n & 255, (n >> 8) & 255, (n >> 16) & 255, (n >>> 24) & 255];
  const dir = (es: [number, number, number, number[]][], at: number) => {
    let extra = at + 2 + es.length * 12 + 4;
    const head = [...u16(es.length)], tail: number[] = [];
    for (const [t, ty, n, d] of es) {
      head.push(...u16(t), ...u16(ty), ...u32(n));
      if (d.length <= 4) head.push(...d, ...Array(4 - d.length).fill(0));
      else (head.push(...u32(extra)), tail.push(...d), (extra += d.length));
    }
    return [...head, 0, 0, 0, 0, ...tail];
  };
  if (gps) {
    const size = dir([...entries, [0x8825, 4, 1, u32(0)]], 8).length;
    out.push(...dir([...entries, [0x8825, 4, 1, u32(8 + size)]], 8), ...dir(gps, 8 + size));
  } else out.push(...dir(entries, 8));
  return Uint8Array.from(out);
}
const text = (s: string) => [...bytes(s + "\0")];
const rat = (...n: number[]) => n.flatMap((x) => [x & 255, x >> 8, 0, 0, 1, 0, 0, 0]);

describe("what's inside a file", () => {
  it("reads a PDF's author, with escapes and hex", async () => {
    const f = await facts("a.pdf", bytes("%PDF-1.4\n<< /Author (Mara \\(front desk\\)) /Producer <4c756d> /CreationDate (D:20261118091500+01'00') >>"));
    expect(f).toMatchObject({ Author: "Mara (front desk)", "Made with": "Lum", Created: "18 Nov 2026, 09:15" });
  });
  it("reads a photo's camera, time and place", async () => {
    const t = tiff([[0x10f, 2, 7, text("Lumora")], [0x110, 2, 3, text("P7")], [0x132, 2, 20, text("2026:09:12 14:20:00")]], [[1, 2, 2, text("S")], [2, 5, 3, rat(33, 30, 0)], [3, 2, 2, text("E")], [4, 5, 3, rat(151, 15, 0)]]);
    const jpg = Uint8Array.from([0xff, 0xd8, 0xff, 0xe1, (t.length + 8) >> 8, (t.length + 8) & 255, ...bytes("Exif\0\0"), ...t, 0xff, 0xda, 0, 2, 0, 0, 0, 0, 0, 0]);
    expect(await facts("a.jpg", jpg)).toMatchObject({ Camera: "Lumora P7", Taken: "12 Sep 2026, 14:20", Place: "-33.50000, 151.25000" });
  });
  it("reads who sent an email and whether that checks out", async () => {
    const f = await facts("a.eml", bytes("Received: from x ([203.0.113.9])\r\nAuthentication-Results: mx; spf=fail; dkim=fail;\r\n dmarc=pass\r\nFrom: =?utf-8?B?QmlsbGluZw==?= <billing@ortho.example>\r\nReply-To: a@other.example\r\nTo: info@dental.example\r\nDate: Tue, 1 Dec 2026 08:12:00 +0000\r\n\r\nHi"));
    expect(f).toMatchObject({ From: "Billing <billing@ortho.example>", "Sender check": "Failed (SPF and DKIM)", "Replies go to": "a@other.example", Sent: "1 Dec 2026, 08:12 UTC", "Sent from address": "203.0.113.9" });
  });
  it("reads a video's place and length", async () => {
    const u32 = (n: number) => String.fromCharCode((n >>> 24) & 255, (n >> 16) & 255, (n >> 8) & 255, n & 255), box = (t: string, d: string) => u32(d.length + 8) + t + d;
    const mvhd = box("mvhd", u32(0) + u32(2082844800 + 1_790_000_000) + u32(0) + u32(1000) + u32(65000) + "\0".repeat(20));
    const f = await facts("a.mp4", bytes(box("ftyp", "isom0000") + box("moov", mvhd + box("udta", box("\xa9xyz", "\0\x10\x15\xc7+52.3702+004.8952/")))));
    expect(f).toMatchObject({ Length: "1:05", Place: "52.37020, 4.89520" });
    expect(f.Created).toMatch(/2026/);
  });
  it("doesn't fail on a cut off or unknown file", async () => {
    for (const s of ["\xff\xd8\xff\xe1", "PK\x03\x04", "\xd0\xcf\x11\xe0abc", "ID3\x04", "RIFF\0\0\0\0WAVEfmt ", "\0\x01\x02"]) await expect(readFileDetails("x", bytes(s))).resolves.toBeTruthy();
    await expect(readFileDetails("x", new Uint8Array())).rejects.toThrow("empty");
  });
});
