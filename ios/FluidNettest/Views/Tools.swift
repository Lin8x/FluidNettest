import SwiftUI

struct ToolkitView: View {
    var body: some View {
        NavigationStack {
            List {
                Section {
                    NavigationLink { BluetoothTool() } label: { TileLabel("Bluetooth scanner", "dot.radiowaves.right", .blue) }
                    NavigationLink { RulerTool() } label: { TileLabel("AR ruler", "ruler", .orange) }
                } header: {
                    Text("Wireless")
                } footer: {
                    Text("Wi-Fi survey and channel advice are in the Android, desktop and web apps: iPhones don't let apps list nearby Wi-Fi networks.")
                }
                Section("Traffic") {
                    NavigationLink { SpeedTool() } label: { TileLabel("Speed test", "speedometer", .purple) }
                    NavigationLink { LeakTool() } label: { TileLabel("VPN and DNS leak test", "lock.trianglebadge.exclamationmark", .purple) }
                }
                Section("Reachability") {
                    NavigationLink { PingTool() } label: { TileLabel("Ping (TCP)", "dot.radiowaves.left.and.right", .green) }
                    NavigationLink { TraceTool() } label: { TileLabel("Traceroute", "point.topleft.down.to.point.bottomright.curvepath", .green) }
                    NavigationLink { PortsTool() } label: { TileLabel("Port scan", "list.bullet.rectangle", .green) }
                }
                Section("Weaknesses") {
                    NavigationLink { VulnTool() } label: { TileLabel("Known vulnerabilities", "ant", .red) }
                    NavigationLink { DefCredsTool() } label: { TileLabel("Default passwords", "key", .red) }
                    NavigationLink { BreachTool() } label: { TileLabel("Password breach check", "person.badge.key", .red) }
                }
                Section("Services") {
                    NavigationLink { TlsTool() } label: { TileLabel("TLS and certificate", "lock.shield", .teal) }
                    NavigationLink { WebTool() } label: { TileLabel("Website security review", "globe", .teal) }
                    NavigationLink { HttpTool() } label: { TileLabel("HTTP request", "arrow.left.arrow.right", .teal) }
                }
                Section("Names") {
                    NavigationLink { DnsTool() } label: { TileLabel("DNS lookup", "text.magnifyingglass", .indigo) }
                    NavigationLink { DomainTool() } label: { TileLabel("Domain and email security", "envelope.badge.shield.half.filled", .indigo) }
                    NavigationLink { RdapTool() } label: { TileLabel("Whois / RDAP", "person.text.rectangle", .indigo) }
                }
                Section("Calculators") {
                    NavigationLink { SubnetTool() } label: { TileLabel("Subnet calculator", "number", .orange) }
                }
            }
            .navigationTitle("Toolkit")

        }
    }
}

private func trimmed(_ s: String) -> String { s.trimmingCharacters(in: .whitespacesAndNewlines) }

struct PingTool: View {
    @Kept("ping.host") private var host = ""
    @Kept("ping.port") private var port = ""
    var body: some View {
        ToolForm("Ping", tool: "ping",
                 note: "Measures how long a TCP connection takes. iPhones can't send ICMP pings, so this connects to a port instead (443, 80 or 22 when you leave it empty).",
                 canRun: !trimmed(host).isEmpty,
                 args: { var a: J = ["host": trimmed(host), "count": 4]; if let p = Int(port) { a["port"] = p }; return a },
                 targets: { [trimmed(host)] },
                 summary: { "\($0.str("received"))/\($0.str("sent")) replies" }) {
            TextField("Host or IP", text: $host).textInputAutocapitalization(.never).autocorrectionDisabled().keyboardType(.URL)
            TextField("Port (optional)", text: $port).keyboardType(.numberPad)
        } output: { r in
            Section("Result") {
                KV("Address", "\(r.str("ip")):\(r.str("port"))")
                KV("Replies", "\(r.str("received")) of \(r.str("sent"))")
                KV("Min / avg / max", r.int("avg") == nil ? "No reply" : "\(r.str("min")) / \(r.str("avg")) / \(r.str("max")) ms")
            }
        }
    }
}

struct PortsTool: View {
    @Kept("ports.targets") private var targets = ""
    @Kept("ports.ports") private var ports = "common"
    @Kept("ports.banners") private var banners = true
    var body: some View {
        ToolForm("Port scan", tool: "ports",
                 note: "Checks which TCP ports accept connections and reads what each service says first. Ports: common (about 100), a list like 22,80,443, or a range like 1-1024.",
                 canRun: !trimmed(targets).isEmpty,
                 args: { ["targets": list(targets), "ports": trimmed(ports), "banners": banners] },
                 targets: { list(targets) },
                 summary: { "\(($0["value"] as? [Any])?.count ?? 0) open" }) {
            TextField("Targets: 192.168.1.10, 10.0.0.0/28", text: $targets).textInputAutocapitalization(.never).autocorrectionDisabled().keyboardType(.URL)
            TextField("Ports", text: $ports).textInputAutocapitalization(.never).autocorrectionDisabled()
            Toggle("Read banners", isOn: $banners)
        } output: { r in
            let rows = ((r["value"] as? [Any]) ?? []).compactMap { $0 as? J }
            Section("\(rows.count) open") {
                if !rows.isEmpty { SaveAllHosts(found: hosts(rows)) }
                if rows.isEmpty { Text("No open ports found.").foregroundStyle(.secondary) }
                ForEach(Array(rows.enumerated()), id: \.offset) { _, p in
                    VStack(alignment: .leading, spacing: 2) {
                        HStack {
                            Text("\(p.str("host")):\(p.str("port"))").font(.system(.body, design: .monospaced))
                            Spacer()
                            Text(p.str("service")).foregroundStyle(.secondary)
                        }
                        if !p.str("banner").isEmpty { Text(p.str("banner")).font(.caption.monospaced()).foregroundStyle(.secondary).lineLimit(3) }
                    }
                }
            }
        }
    }
    /// One entry per address, with the SSH port when it's on 2222.
    private func hosts(_ rows: [J]) -> [HostRec] {
        var out: [HostRec] = []
        for r in rows {
            let ip = r.str("ip")
            guard !out.contains(where: { $0.address == ip }) else { continue }
            let ports = rows.filter { $0.str("ip") == ip }.map { $0.str("port") }
            let name = r.str("host")
            out.append(HostRec(id: UUID().uuidString, name: name.isEmpty ? ip : name, address: ip, port: !ports.contains("22") && ports.contains("2222") ? 2222 : 22))
        }
        return out
    }
    private func list(_ s: String) -> [String] {
        s.split(whereSeparator: { $0 == "," || $0 == " " || $0 == "\n" }).map(String.init).filter { !$0.isEmpty }
    }
}

struct TlsTool: View {
    @Kept("tls.host") private var host = ""
    @Kept("tls.port") private var port = "443"
    var body: some View {
        ToolForm("TLS", tool: "tls",
                 note: "Reviews a TLS service: protocol version, cipher, certificate chain, expiry and trust. Ports 25, 587 and 2525 use STARTTLS.",
                 canRun: !trimmed(host).isEmpty,
                 args: { ["host": trimmed(host), "port": Int(port) ?? 443] },
                 targets: { [trimmed(host)] },
                 summary: { "\($0.str("protocol")), \($0.bool("trusted") ? "trusted" : "not trusted")" }) {
            TextField("Host", text: $host).textInputAutocapitalization(.never).autocorrectionDisabled().keyboardType(.URL)
            TextField("Port", text: $port).keyboardType(.numberPad)
        } output: { r in
            Section("Connection") {
                KV("Protocol", r.str("protocol"))
                KV("Cipher", r.str("cipher"))
                KV("ALPN", r.str("alpn"))
                KV("Trusted", r.bool("trusted") ? "Yes" : "No: \(r.str("trust_error"))")
            }
            if let leaf = r.arr("chain").first {
                Section("Certificate") {
                    KV("Subject", leaf.str("subject"))
                    KV("Issuer", leaf.str("issuer"))
                    KV("Names", leaf.strings("names").joined(separator: ", "))
                    KV("Expires", "\(leaf.str("not_after")) (\(leaf.str("days_left")) days)")
                    KV("Key", leaf.str("key"))
                }
            }
            ChecksSection(checks: Check.list(r), target: "\(trimmed(host)):\(port)", tool: "tls", evidence: prettyJSON(r))
        }
    }
}

struct WebTool: View {
    @Kept("web.url") private var url = ""
    var body: some View {
        ToolForm("Website review", tool: "http_review",
                 note: "Checks HTTPS redirects, security headers, cookies and what the site reveals about its software. One normal page request, nothing intrusive.",
                 canRun: !trimmed(url).isEmpty,
                 args: { ["url": trimmed(url)] },
                 targets: { [trimmed(url)] },
                 summary: { "Grade \($0.str("grade"))" }) {
            TextField("https://example.com", text: $url).textInputAutocapitalization(.never).autocorrectionDisabled().keyboardType(.URL)
        } output: { r in
            Section("Result") {
                HStack {
                    Text(r.str("grade")).font(.system(size: 44, weight: .bold, design: .rounded))
                    VStack(alignment: .leading) {
                        Text("Score \(r.str("score"))/100")
                        Text(r.str("final_url")).font(.caption).foregroundStyle(.secondary).lineLimit(2)
                    }
                }
                KV("Technology", r.strings("tech").joined(separator: ", "))
            }
            ChecksSection(checks: Check.list(r), target: r.str("final_url"), tool: "http_review", evidence: r.pairs("headers").map { "\($0.0): \($0.1)" }.joined(separator: "\n"))
        }
    }
}

struct HttpTool: View {
    @Kept("http.url") private var url = ""
    @Kept("http.method") private var method = "GET"
    var body: some View {
        ToolForm("HTTP request", tool: "http",
                 note: "Sends one request and shows the status, headers and the start of the body.",
                 canRun: !trimmed(url).isEmpty,
                 args: { ["url": trimmed(url), "method": method] },
                 targets: { [trimmed(url)] },
                 summary: { "\($0.str("status")) \($0.str("reason"))" }) {
            TextField("https://example.com/path", text: $url).textInputAutocapitalization(.never).autocorrectionDisabled().keyboardType(.URL)
            Picker("Method", selection: $method) {
                ForEach(["GET", "HEAD", "OPTIONS", "POST"], id: \.self) { Text($0) }
            }
        } output: { r in
            Section("Response") {
                KV("Status", "\(r.str("status")) \(r.str("reason"))")
                KV("Version", r.str("version"))
                KV("Time", "\(r.str("ms")) ms")
            }
            Section("Headers") {
                ForEach(Array(r.pairs("headers").enumerated()), id: \.offset) { _, h in
                    KV(h.0, h.1)
                }
            }
            Section("Body") {
                Text(r.str("body").prefix(4000)).font(.caption.monospaced()).textSelection(.enabled)
            }
        }
    }
}

struct DnsTool: View {
    @Kept("dns.name") private var name = ""
    @Kept("dns.type") private var type = "A"
    @Kept("dns.server") private var server = "system"
    var body: some View {
        ToolForm("DNS", tool: "dns",
                 note: "Looks up records through the system resolver or a privacy resolver over HTTPS or TLS.",
                 canRun: !trimmed(name).isEmpty,
                 args: { ["name": trimmed(name), "types": type == "ALL" ? [] : [type], "server": server] },
                 targets: { [] },
                 summary: { _ in "Looked up \(trimmed(name))" }) {
            TextField("example.com or an IP", text: $name).textInputAutocapitalization(.never).autocorrectionDisabled().keyboardType(.URL)
            Picker("Type", selection: $type) {
                ForEach(["ALL", "A", "AAAA", "MX", "TXT", "NS", "CNAME", "SOA", "CAA", "SRV", "PTR"], id: \.self) { Text($0) }
            }
            Picker("Resolver", selection: $server) {
                Text("System").tag("system")
                Text("Cloudflare (HTTPS)").tag("cloudflare-https")
                Text("Google (HTTPS)").tag("google-https")
                Text("Quad9 (HTTPS)").tag("quad9-https")
                Text("Cloudflare (TLS)").tag("cloudflare-tls")
            }
        } output: { r in
            let answers = ((r["value"] as? [Any]) ?? []).compactMap { $0 as? J }
            ForEach(Array(answers.enumerated()), id: \.offset) { _, a in
                Section("\(a.str("type")) · \(a.str("ms")) ms") {
                    if !a.str("error").isEmpty { Text(a.str("error")).foregroundStyle(.red) }
                    if a.arr("records").isEmpty && a.str("error").isEmpty { Text("No records").foregroundStyle(.secondary) }
                    ForEach(Array(a.arr("records").enumerated()), id: \.offset) { _, rec in
                        VStack(alignment: .leading) {
                            Text(rec.str("data")).font(.system(.callout, design: .monospaced)).textSelection(.enabled)
                            Text("TTL \(rec.str("ttl"))").font(.caption2).foregroundStyle(.secondary)
                        }
                    }
                }
            }
        }
    }
}

struct DomainTool: View {
    @Kept("domain.domain") private var domain = ""
    var body: some View {
        ToolForm("Domain and email", tool: "domain",
                 note: "Checks SPF, DMARC, common DKIM selectors, MTA-STS, TLS-RPT, CAA and DNSSEC.",
                 canRun: !trimmed(domain).isEmpty,
                 args: { ["domain": trimmed(domain)] },
                 targets: { [] },
                 summary: { "\(Check.list($0).filter { $0.severity != "pass" }.count) notes" }) {
            TextField("example.com", text: $domain).textInputAutocapitalization(.never).autocorrectionDisabled().keyboardType(.URL)
        } output: { r in
            Section("Records") {
                KV("MX", r.strings("mx").joined(separator: "\n"))
                KV("SPF", r.str("spf"))
                KV("DMARC", r.str("dmarc"))
                KV("DKIM", r.strings("dkim").joined(separator: ", "))
                KV("DNSSEC", r.bool("dnssec") ? "Signed" : "Not signed")
            }
            ChecksSection(checks: Check.list(r), target: trimmed(domain), tool: "domain", evidence: prettyJSON(r))
        }
    }
}

struct RdapTool: View {
    @Kept("rdap.q") private var q = ""
    var body: some View {
        ToolForm("Whois / RDAP", tool: "rdap",
                 note: "Who a domain, IP address or AS number is registered to, through the registries' RDAP service.",
                 canRun: !trimmed(q).isEmpty,
                 args: { ["q": trimmed(q)] },
                 targets: { [] },
                 summary: { $0.str("name") }) {
            TextField("example.com, 1.1.1.1 or AS13335", text: $q).textInputAutocapitalization(.never).autocorrectionDisabled()
        } output: { r in
            Section("Registration") {
                KV("Name", r.str("name"))
                KV("Handle", r.str("handle"))
                KV("Kind", r.str("kind"))
                KV("Country", r.str("country"))
                KV("Range", r.str("range"))
                KV("Status", r.strings("status").joined(separator: ", "))
                KV("Name servers", r.strings("nameservers").joined(separator: "\n"))
            }
            Section("Events") {
                ForEach(Array(r.pairs("events").enumerated()), id: \.offset) { _, e in KV(e.0, e.1) }
            }
        }
    }
}

struct SubnetTool: View {
    @Kept("subnet.input") private var input = ""
    var body: some View {
        ToolForm("Subnet", tool: "subnet",
                 note: "IPv4 or IPv6 with a prefix (192.168.1.0/24) or a mask (10.0.0.1 255.255.255.0).",
                 canRun: !trimmed(input).isEmpty,
                 args: { ["q": trimmed(input)] },
                 targets: { [] }) {
            TextField("192.168.1.10/24", text: $input).textInputAutocapitalization(.never).autocorrectionDisabled()
        } output: { r in
            Section("Result") {
                KV("Network", "\(r.str("network"))/\(r.str("prefix"))")
                KV("Netmask", r.str("netmask"))
                KV("Wildcard", r.str("wildcard"))
                KV("Broadcast", r.str("broadcast"))
                KV("Hosts", "\(r.str("first_host")) – \(r.str("last_host"))")
                KV("Usable", r.str("hosts"))
                KV("Kind", r.str("kind"))
            }
        }
    }
}
