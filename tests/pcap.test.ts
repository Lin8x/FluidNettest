import { describe, expect, it } from "vitest";
import { compileFilter, conversations, decodeAll, followStream, hexDump, protocolStats, writePcap, PcapError } from "../src/core/pcap";

const bytes = (...parts: (number[] | Uint8Array | string)[]) =>
  new Uint8Array(parts.flatMap((p) => (typeof p === "string" ? [...new TextEncoder().encode(p)] : [...p])));
const be16 = (n: number) => [n >> 8, n & 255];
const ip = (s: string) => s.split(".").map(Number);
const eth = (type: number) => [...[0, 1, 2, 3, 4, 5], ...[6, 7, 8, 9, 10, 11], ...be16(type)];
function ipv4(src: string, dst: string, proto: number, payload: Uint8Array) {
  return bytes([0x45, 0, ...be16(20 + payload.length), 0, 0, 0, 0, 64, proto, 0, 0, ...ip(src), ...ip(dst)], payload);
}
const udp = (sp: number, dp: number, payload: Uint8Array) => bytes([...be16(sp), ...be16(dp), ...be16(8 + payload.length), 0, 0], payload);
const tcp = (sp: number, dp: number, payload: Uint8Array, flags = 0x18) => bytes([...be16(sp), ...be16(dp), 0, 0, 0, 1, 0, 0, 0, 0, 0x50, flags, ...be16(1024), 0, 0, 0, 0], payload);

function dnsQuery(name: string) {
  const q = name.split(".").flatMap((l) => [l.length, ...new TextEncoder().encode(l)]);
  return bytes([0x12, 0x34, 0x01, 0x00, 0, 1, 0, 0, 0, 0, 0, 0], q, [0, 0, 1, 0, 1]);
}
function clientHello(sni: string) {
  const name = [...new TextEncoder().encode(sni)];
  const ext = [0, 0, ...be16(name.length + 5), ...be16(name.length + 3), 0, ...be16(name.length), ...name];
  const body = [3, 3, ...new Array(32).fill(0), 0, 0, 2, 0x13, 0x01, 1, 0, ...be16(ext.length), ...ext];
  const hs = [1, 0, ...be16(body.length), ...body];
  return bytes([22, 3, 1, ...be16(hs.length), ...hs]);
}

const frames = [
  bytes(eth(0x0800), ipv4("192.168.1.20", "192.168.1.1", 17, udp(50000, 53, dnsQuery("example.com")))),
  bytes(eth(0x0800), ipv4("192.168.1.20", "93.184.216.34", 6, tcp(50001, 443, clientHello("example.com")))),
  bytes(eth(0x0800), ipv4("192.168.1.52", "192.168.1.20", 6, tcp(23, 50002, bytes("login: ")))),
  bytes(eth(0x0800), ipv4("192.168.1.20", "192.168.1.52", 6, tcp(50002, 23, bytes("admin\r\n")))),
  bytes(eth(0x0806), [0, 1, 8, 0, 6, 4, 0, 1, 6, 7, 8, 9, 10, 11, ...ip("192.168.1.20"), 0, 0, 0, 0, 0, 0, ...ip("192.168.1.1")]),
  bytes(eth(0x0800), ipv4("192.168.1.20", "192.168.1.10", 6, tcp(50003, 80, bytes("GET /admin HTTP/1.1\r\nHost: nas\r\nAuthorization: Basic YWRtaW46YWRtaW4=\r\n\r\n")))),
].map((data, i) => ({ time: 1_700_000_000_000 + i * 250, data }));

describe("pcap", () => {
  const list = decodeAll(writePcap(frames));

  it("reads and decodes each layer", () => {
    expect(list).toHaveLength(6);
    expect(list.map((p) => p.proto)).toEqual(["DNS", "TLS", "Telnet", "Telnet", "ARP", "HTTP"]);
    expect(list[0].info).toContain("A example.com");
    expect(list[1].info).toBe("Client hello, server name example.com");
    expect(list[4].info).toBe("Who has 192.168.1.1? Tell 192.168.1.20");
    expect(list[1].t).toBeCloseTo(0.25);
  });

  it("flags logins sent in clear text", () => {
    expect(list[2].warn).toMatch(/Telnet sent a login/);
    expect(list[5].warn).toMatch(/HTTP sent a login/);
    expect(list[1].warn).toBeUndefined();
  });

  it("filters like Wireshark", () => {
    const f = (s: string) => list.filter(compileFilter(s)).map((p) => p.no);
    expect(f("dns")).toEqual([1]);
    expect(f("tls || dns")).toEqual([1, 2]);
    expect(f("ip.addr == 192.168.1.52")).toEqual([3, 4]);
    expect(f("tcp.port == 23 && !(ip.src == 192.168.1.52)")).toEqual([4]);
    expect(f("tcp and not telnet")).toEqual([2, 6]);
    expect(f("")).toHaveLength(6);
    expect(() => compileFilter("ip.addr ==")).toThrow(PcapError);
    expect(() => compileFilter("frobnicate.x == 1")).toThrow(/Unknown field/);
  });

  it("summarizes conversations, protocols and streams", () => {
    expect(conversations(list).find((c) => c.b === "192.168.1.52")?.packets).toBe(2);
    expect(protocolStats(list)[0]).toEqual(["Telnet", 2]);
    expect(followStream(list, list[2]).text).toContain("login:");
    expect(hexDump(list[0].bytes).split("\n")[0]).toMatch(/^0000  00 01 02 03/);
  });

  it("skips IPv6 extension headers (MLD reports behind hop-by-hop)", () => {
    const src = [0xfe, 0x80, ...new Array(13).fill(0), 1];
    const dst = [0xff, 0x02, ...new Array(13).fill(0), 0x16];
    const hop = [58, 0, 5, 2, 0, 0, 1, 0]; // next: ICMPv6, router alert
    const icmp = [143, 0, 0, 0, 0, 0, 0, 0];
    const ip6 = [0x60, 0, 0, 0, ...be16(hop.length + icmp.length), 0, 1, ...src, ...dst, ...hop, ...icmp];
    const [p] = decodeAll(writePcap([{ time: 0, data: bytes(eth(0x86dd), ip6) }]));
    expect(p.proto).toBe("ICMPv6");
    expect(p.info).toContain("Multicast listener report");
  });

  it("refuses files that aren't captures", () => {
    expect(() => decodeAll(new TextEncoder().encode("this is not a capture file at all"))).toThrow(PcapError);
  });

  it("reads pcapng", () => {
    // Section header, one Ethernet interface, one enhanced packet block.
    const le32 = (n: number) => [n & 255, (n >> 8) & 255, (n >> 16) & 255, (n >>> 24) & 255];
    const shb = [...le32(0x0a0d0d0a), ...le32(28), ...le32(0x1a2b3c4d), 1, 0, 0, 0, ...le32(0xffffffff), ...le32(0xffffffff), ...le32(28)];
    const idb = [...le32(1), ...le32(20), 1, 0, 0, 0, ...le32(65535), ...le32(20)];
    const data = [...frames[0].data];
    const pad = (4 - (data.length % 4)) % 4;
    const len = 32 + data.length + pad;
    const ts = 1_700_000_000_000_000;
    const epb = [...le32(6), ...le32(len), ...le32(0), ...le32(Math.floor(ts / 2 ** 32)), ...le32(ts % 2 ** 32), ...le32(data.length), ...le32(data.length), ...data, ...new Array(pad).fill(0), ...le32(len)];
    const r = decodeAll(new Uint8Array([...shb, ...idb, ...epb]));
    expect(r).toHaveLength(1);
    expect(r[0].proto).toBe("DNS");
    expect(new Date(r[0].time).getUTCFullYear()).toBe(2023);
  });
});
