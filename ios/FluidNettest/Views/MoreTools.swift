import ARKit
import CoreBluetooth
import CryptoKit
import SceneKit
import SwiftUI

// Tools added alongside the Wi-Fi survey (0.6): traceroute, VPN/DNS leak test, known
// vulnerabilities, default passwords, password breach check, speed test, Bluetooth scanner and
// the AR ruler. The first four run in the shared engine, like the desktop app; the rest use
// iPhone frameworks directly. iPhones can't list nearby Wi-Fi networks, so the Wi-Fi survey
// and channel advisor stay on Android, desktop and the web app.

private func clean(_ s: String) -> String { s.trimmingCharacters(in: .whitespacesAndNewlines) }

// MARK: - Engine tools

struct TraceTool: View {
    @Kept("trace.host") private var host = ""
    var body: some View {
        ToolForm("Traceroute", tool: "traceroute",
                 note: "Shows each router between this iPhone and the host, and how long each one takes to answer.",
                 canRun: !clean(host).isEmpty,
                 args: { ["host": clean(host)] },
                 targets: { [clean(host)] },
                 summary: { "\($0.arr("hops").count) hops" + ($0.bool("reached") ? "" : ", not reached") }) {
            TextField("Host or IP", text: $host).textInputAutocapitalization(.never).autocorrectionDisabled().keyboardType(.URL)
        } output: { r in
            Section(r.bool("reached") ? "Reached \(r.str("ip"))" : "Didn't reach \(r.str("ip"))") {
                ForEach(Array(r.arr("hops").enumerated()), id: \.offset) { _, h in
                    let times = ((h["times"] as? [Any]) ?? []).compactMap { ($0 as? NSNumber)?.doubleValue }
                    HStack {
                        Text(h.str("ttl")).monospacedDigit().foregroundStyle(.secondary).frame(width: 28, alignment: .trailing)
                        Text(h.str("ip").isEmpty ? "*" : h.str("ip")).font(.system(.body, design: .monospaced))
                        Spacer()
                        Text(times.isEmpty ? "no reply" : String(format: "%.0f ms", times.min() ?? 0)).foregroundStyle(.secondary)
                    }
                }
            }
        }
    }
}

struct LeakTool: View {
    var body: some View {
        ToolForm("VPN and DNS leak test", tool: "leak_test",
                 note: "Checks which public address and which DNS resolvers the internet sees, so you can tell whether your VPN covers everything. Turn on the VPN first.",
                 args: { [:] },
                 targets: { [] },
                 summary: { r in Check.list(r).first { $0.severity != "pass" }?.title ?? "No leaks" }) {
            EmptyView()
        } output: { r in
            Section("What the internet sees") {
                if let v4 = r["ipv4"] as? J { KV("IPv4", "\(v4.str("ip")) · \(v4.str("owner")) \(v4.str("country"))") }
                if let v6 = r["ipv6"] as? J { KV("IPv6", "\(v6.str("ip")) · \(v6.str("owner")) \(v6.str("country"))") }
                ForEach(Array(r.arr("resolvers").enumerated()), id: \.offset) { _, s in
                    KV("DNS resolver", "\(s.str("ip")) · \(s.str("owner")) \(s.str("country"))")
                }
                KV("VPN", r.str("vpn").isEmpty ? "None found" : r.str("vpn"))
            }
            ChecksSection(checks: Check.list(r), target: "this device", tool: "leak_test", evidence: prettyJSON(r))
        }
    }
}

struct VulnTool: View {
    @Kept("vuln.host") private var host = ""
    @Kept("vuln.banner") private var banner = ""
    @Kept("vuln.product") private var product = ""
    @Kept("vuln.version") private var version = ""
    var body: some View {
        List {
            Section {
                NavigationLink("Match a service banner") {
                    ToolForm("Known vulnerabilities", tool: "vuln_match",
                             note: "Paste what a service says first (from Port scan), for example \"SSH-2.0-OpenSSH_8.9p1\". It's matched against well-known, serious flaws. Nothing is sent anywhere.",
                             canRun: !clean(banner).isEmpty,
                             args: { ["services": [["host": clean(host), "port": 0, "banner": clean(banner)]]] },
                             targets: { [] },
                             summary: { "\($0.arr("matches").count) matches" }) {
                        TextField("Host (optional)", text: $host).textInputAutocapitalization(.never).autocorrectionDisabled()
                        TextField("Banner", text: $banner, axis: .vertical).textInputAutocapitalization(.never).autocorrectionDisabled()
                    } output: { r in
                        VulnRows(items: r.arr("matches"), target: clean(host))
                    }
                }
                NavigationLink("Look up a product in the NVD") {
                    ToolForm("NVD lookup", tool: "vuln_nvd",
                             note: "Asks the US National Vulnerability Database for published flaws in this product and version.",
                             canRun: !clean(product).isEmpty && !clean(version).isEmpty,
                             args: { ["product": clean(product), "version": clean(version)] },
                             targets: { [] },
                             summary: { "\((($0["value"] as? [Any]) ?? []).count) CVEs" }) {
                        TextField("Product, for example openssh", text: $product).textInputAutocapitalization(.never).autocorrectionDisabled()
                        TextField("Version, for example 8.9", text: $version).textInputAutocapitalization(.never).autocorrectionDisabled()
                    } output: { r in
                        VulnRows(items: ((r["value"] as? [Any]) ?? []).compactMap { $0 as? J }, target: clean(product))
                    }
                }
            } footer: {
                Text("Matches are a lead, not proof: vendors often patch without changing the version number.")
            }
        }
        .navigationTitle("Known vulnerabilities")
    }
}

private struct VulnRows: View {
    let items: [J]
    let target: String
    @EnvironmentObject private var store: Store
    @State private var added: Int?
    var body: some View {
        Section("\(items.count) found") {
            if items.isEmpty { Text("Nothing known matches.").foregroundStyle(.secondary) }
            ForEach(Array(items.enumerated()), id: \.offset) { _, m in
                VStack(alignment: .leading, spacing: 4) {
                    HStack {
                        SeverityBadge(severity: m.str("severity").isEmpty ? "info" : m.str("severity"))
                        Text(m.str("cve")).font(.subheadline.weight(.semibold))
                        if m.bool("kev") { Text("Exploited").font(.caption2.weight(.bold)).foregroundStyle(.red) }
                    }
                    Text(m.str("title").isEmpty ? m.str("text") : m.str("title")).font(.footnote).foregroundStyle(.secondary)
                }
            }
            if !items.isEmpty {
                Button(added == nil ? "Add to findings" : "Added \(added!) to findings") {
                    let checks = items.map { m in
                        Check(["id": m.str("cve"), "title": "\(m.str("cve")): \(m.str("title").isEmpty ? m.str("text") : m.str("title"))",
                               "severity": m.str("severity").isEmpty ? "medium" : m.str("severity"),
                               "detail": m.str("note"), "fix": "Update to a version with the fix."])
                    }
                    added = store.addFindings(checks, target: target, tool: "vuln", evidence: prettyJSON(items))
                }
                .disabled(added != nil)
            }
        }
    }
}

struct DefCredsTool: View {
    @Kept("defcreds.targets") private var targets = ""
    var body: some View {
        ToolForm("Default passwords", tool: "default_creds",
                 note: "Tries a short list of factory logins (admin/admin and the like) against web logins and SSH, slowly, and logs nothing in. Only for devices you're allowed to test.",
                 canRun: !clean(targets).isEmpty,
                 args: { ["targets": targets.split(separator: ",").map { clean(String($0)) }.filter { !$0.isEmpty }] },
                 targets: { targets.split(separator: ",").map { clean(String($0)) }.filter { !$0.isEmpty } },
                 summary: { "\($0.arr("hits").count) default logins work" }) {
            TextField("Targets: 192.168.1.1, printer.local", text: $targets).textInputAutocapitalization(.never).autocorrectionDisabled().keyboardType(.URL)
        } output: { r in
            Section("\(r.arr("hits").count) factory logins work") {
                ForEach(Array(r.arr("hits").enumerated()), id: \.offset) { _, h in
                    KV("\(h.str("target")) · \(h.str("service"))", "\(h.str("user")) / \(h.str("password"))")
                }
                ForEach(r.strings("safe"), id: \.self) { s in Label(s, systemImage: "checkmark.shield").foregroundStyle(.green) }
                ForEach(r.strings("skipped"), id: \.self) { s in Label(s, systemImage: "minus.circle").foregroundStyle(.secondary) }
            }
            ChecksSection(checks: r.arr("hits").map { h in
                Check(["id": "defcreds.\(h.str("service"))", "title": "Factory login works on \(h.str("service"))", "severity": "critical",
                       "detail": "\(h.str("user")) with the default password logs in to \(h.str("target")).",
                       "fix": "Set a strong, unique password and turn off remote admin you don't need."])
            }, target: r.arr("hits").first?.str("target") ?? "", tool: "default_creds", evidence: prettyJSON(r))
        }
    }
}

// MARK: - Password breach check

struct BreachTool: View {
    @Kept("breach.password") private var password = ""
    @Kept("breach.busy") private var busy = false
    @Kept("breach.count") private var count: Int? = nil
    @Kept("breach.error") private var error: String? = nil

    var body: some View {
        Form {
            Section {
                SecureField("Password", text: $password)
            } footer: {
                Text("Only the first 5 characters of the password's SHA-1 hash leave this iPhone (Have I Been Pwned's range lookup), so nobody learns the password.")
            }
            Section {
                Button {
                    Task { await check() }
                } label: {
                    HStack { Text("Check"); Spacer(); if busy { ProgressView() } }
                }
                .disabled(password.isEmpty || busy)
            }
            if let e = error { Section { Label(e, systemImage: "exclamationmark.triangle").foregroundStyle(.red) } }
            if let c = count {
                Section("Result") {
                    if c == 0 {
                        Label("Not in any known breach", systemImage: "checkmark.shield").foregroundStyle(.green)
                    } else {
                        Label("Seen \(c.formatted()) times in breaches. Don't use it.", systemImage: "xmark.shield").foregroundStyle(.red)
                    }
                }
            }
        }
        .navigationTitle("Password breach check")
    }

    private func check() async {
        busy = true
        error = nil
        count = nil
        let time = FinishingTime("breach")
        defer {
            busy = false
            time.end()
        }
        let hex = Insecure.SHA1.hash(data: Data(password.utf8)).map { String(format: "%02X", $0) }.joined()
        let prefix = String(hex.prefix(5)), rest = String(hex.dropFirst(5))
        var req = URLRequest(url: URL(string: "https://api.pwnedpasswords.com/range/\(prefix)")!)
        req.setValue("true", forHTTPHeaderField: "Add-Padding")
        do {
            let (d, _) = try await URLSession.shared.data(for: req)
            let body = String(decoding: d, as: UTF8.self)
            count = body.split(whereSeparator: \.isNewline).compactMap { line -> Int? in
                let p = line.split(separator: ":")
                guard p.count == 2, p[0].uppercased() == rest else { return nil }
                return Int(p[1].trimmingCharacters(in: .whitespaces))
            }.first ?? 0
        } catch {
            self.error = error.localizedDescription
        }
    }
}

// MARK: - Speed test against your own Agent

struct SpeedTool: View {
    @AppStorage("speed.server") private var server = ""
    @AppStorage("speed.token") private var token = ""
    @Kept("speed.busy") private var busy = false
    @Kept("speed.step") private var step = ""
    @Kept("speed.ping") private var ping: Double? = nil
    @Kept("speed.jitter") private var jitter: Double? = nil
    @Kept("speed.down") private var down: Double? = nil
    @Kept("speed.up") private var up: Double? = nil
    @Kept("speed.error") private var error: String? = nil

    var body: some View {
        Form {
            Section {
                TextField("Agent address, https://…", text: $server).textInputAutocapitalization(.never).autocorrectionDisabled().keyboardType(.URL)
                SecureField("Agent token", text: $token)
            } footer: {
                Text("Measures against your own FluidNettest server (Agent), so no third party sees the test. Make a token in the server's settings.")
            }
            Section {
                Button {
                    Task { await run() }
                } label: {
                    HStack { Text(busy ? step : "Start"); Spacer(); if busy { ProgressView() } }
                }
                .disabled(busy || clean(server).isEmpty || token.isEmpty)
            }
            if let e = error { Section { Label(e, systemImage: "exclamationmark.triangle").foregroundStyle(.red) } }
            if ping != nil || down != nil {
                Section("Result") {
                    KV("Download", down.map { String(format: "%.1f Mbit/s", $0) } ?? "")
                    KV("Upload", up.map { String(format: "%.1f Mbit/s", $0) } ?? "")
                    KV("Ping", ping.map { String(format: "%.0f ms", $0) } ?? "")
                    KV("Jitter", jitter.map { String(format: "%.1f ms", $0) } ?? "")
                }
            }
        }
        .navigationTitle("Speed test")
    }

    private func request(_ path: String) -> URLRequest {
        let base = clean(server).trimmingCharacters(in: CharacterSet(charactersIn: "/"))
        var r = URLRequest(url: URL(string: "\(base)/api/v1/agent/speed/\(path)")!)
        r.setValue("Bearer \(token)", forHTTPHeaderField: "Authorization")
        r.cachePolicy = .reloadIgnoringLocalCacheData
        r.timeoutInterval = 20
        return r
    }

    private func run() async {
        guard URL(string: clean(server))?.scheme?.hasPrefix("http") == true else {
            error = "The address should start with https://"
            return
        }
        busy = true
        error = nil
        ping = nil; jitter = nil; down = nil; up = nil
        let time = FinishingTime("speed")
        defer {
            busy = false
            time.end()
        }
        do {
            step = "Ping"
            var times: [Double] = []
            for i in 0..<8 {
                let t = Date()
                let (_, resp) = try await URLSession.shared.data(for: request("down?bytes=1&n=\(i)"))
                if (resp as? HTTPURLResponse)?.statusCode != 200 { throw Engine.Failure(message: "The Agent refused the test. Check the token.") }
                times.append(Date().timeIntervalSince(t) * 1000)
            }
            let sorted = times.sorted()
            ping = sorted[sorted.count / 2]
            jitter = zip(times, times.dropFirst()).map { abs($0 - $1) }.reduce(0, +) / Double(max(times.count - 1, 1))

            step = "Download"
            let size = 25 * 1024 * 1024
            var t = Date()
            let (d, _) = try await URLSession.shared.data(for: request("down?bytes=\(size)"))
            down = Double(d.count * 8) / Date().timeIntervalSince(t) / 1_000_000

            step = "Upload"
            var r = request("up")
            r.httpMethod = "POST"
            let payload = Data((0..<(10 * 1024 * 1024)).map { _ in UInt8.random(in: 0...255) })
            t = Date()
            _ = try await URLSession.shared.upload(for: r, from: payload)
            up = Double(payload.count * 8) / Date().timeIntervalSince(t) / 1_000_000
        } catch {
            self.error = error.localizedDescription
        }
    }
}

// MARK: - Bluetooth scanner

struct BtDevice: Identifiable {
    let id: UUID
    var name: String
    var rssi: Int
    var company: String
    var tracker: String?
    var seen: Date
}

@MainActor
final class BtScanner: NSObject, ObservableObject, CBCentralManagerDelegate {
    /// One scanner for the app, so a scan goes on while you look at another screen.
    static let shared = BtScanner()
    @Published var devices: [UUID: BtDevice] = [:]
    @Published var scanning = false
    @Published var problem: String?
    private var central: CBCentralManager?

    func start() {
        devices = [:]
        problem = nil
        if central == nil { central = CBCentralManager(delegate: self, queue: nil) } else { begin() }
    }

    func stop() {
        central?.stopScan()
        scanning = false
    }

    private func begin() {
        guard let c = central, c.state == .poweredOn else { return }
        c.scanForPeripherals(withServices: nil, options: [CBCentralManagerScanOptionAllowDuplicatesKey: true])
        scanning = true
        Task { @MainActor in
            try? await Task.sleep(for: .seconds(15))
            self.stop()
        }
    }

    nonisolated func centralManagerDidUpdateState(_ central: CBCentralManager) {
        let state = central.state
        Task { @MainActor in
            switch state {
            case .poweredOn: self.begin()
            case .unauthorized: self.problem = "Bluetooth is off for FluidNettest. Turn it on in Settings > Privacy & Security > Bluetooth."
            case .poweredOff: self.problem = "Bluetooth is off."
            case .unsupported: self.problem = "This device has no Bluetooth LE."
            default: break
            }
        }
    }

    nonisolated func centralManager(_ central: CBCentralManager, didDiscover peripheral: CBPeripheral,
                                    advertisementData: [String: Any], rssi RSSI: NSNumber) {
        let id = peripheral.identifier
        let name = (advertisementData[CBAdvertisementDataLocalNameKey] as? String) ?? peripheral.name ?? ""
        let mfr = advertisementData[CBAdvertisementDataManufacturerDataKey] as? Data
        let uuids = (advertisementData[CBAdvertisementDataServiceUUIDsKey] as? [CBUUID]) ?? []
        let rssi = RSSI.intValue
        Task { @MainActor in
            let (company, tracker) = BtScanner.identify(mfr: mfr, services: uuids.map { $0.uuidString.uppercased() })
            self.devices[id] = BtDevice(id: id, name: name, rssi: rssi, company: company, tracker: tracker, seen: Date())
        }
    }

    /// Company from the manufacturer data's first two bytes, and whether it looks like an item tracker.
    static func identify(mfr: Data?, services: [String]) -> (String, String?) {
        var company = ""
        var tracker: String?
        if let m = mfr, m.count >= 2 {
            let cid = Int(m[m.startIndex]) | Int(m[m.startIndex + 1]) << 8
            company = companies[cid] ?? String(format: "Company 0x%04X", cid)
            if cid == 0x004C, m.count >= 3, m[m.startIndex + 2] == 0x12 { tracker = "Find My accessory (AirTag or similar)" }
        }
        if services.contains("FEED") || services.contains("FEEC") { tracker = "Tile" }
        if services.contains("FD5A") { tracker = "Samsung SmartTag" }
        if services.contains("FCB2") { tracker = "Unknown tracker (Find My Device network)" }
        return (company, tracker)
    }

    static let companies: [Int: String] = [
        0x004C: "Apple", 0x0006: "Microsoft", 0x0075: "Samsung", 0x00E0: "Google", 0x0087: "Garmin",
        0x0157: "Huami", 0x038F: "Xiaomi", 0x0059: "Nordic Semiconductor", 0x000D: "Texas Instruments",
        0x0171: "Amazon", 0x02E5: "Espressif", 0x01DA: "Logitech", 0x0499: "Ruuvi", 0x00D2: "Bose",
        0x012D: "Sony", 0x0310: "SMART Technologies", 0x0822: "Tile",
    ]
}

struct BluetoothTool: View {
    @ObservedObject private var bt = BtScanner.shared
    private var rows: [BtDevice] { bt.devices.values.sorted { $0.rssi > $1.rssi } }

    var body: some View {
        List {
            Section {
                Button(bt.scanning ? "Stop" : "Scan for 15 seconds") { bt.scanning ? bt.stop() : bt.start() }
                if let p = bt.problem { Label(p, systemImage: "exclamationmark.triangle").foregroundStyle(.orange) }
            } footer: {
                Text("Lists Bluetooth LE devices nearby and flags item trackers. iPhones show a random id for each device, not its real address.")
            }
            let trackers = rows.filter { $0.tracker != nil }
            if !trackers.isEmpty {
                Section("Possible trackers") { ForEach(trackers) { BtRow(d: $0) } }
            }
            Section("\(rows.count) devices") { ForEach(rows) { BtRow(d: $0) } }
        }
        .navigationTitle("Bluetooth scanner")
    }
}

private struct BtRow: View {
    let d: BtDevice
    var body: some View {
        HStack {
            VStack(alignment: .leading, spacing: 2) {
                Text(d.name.isEmpty ? "Unnamed device" : d.name)
                Text([d.tracker, d.company.isEmpty ? nil : d.company].compactMap { $0 }.joined(separator: " · "))
                    .font(.caption).foregroundStyle(d.tracker == nil ? Color.secondary : Color.orange)
            }
            Spacer()
            VStack(alignment: .trailing) {
                Text("\(d.rssi) dBm").monospacedDigit()
                // Rough distance from a typical 1 m reading of -59 dBm.
                Text(String(format: "~%.1f m", pow(10, Double(-59 - d.rssi) / 20))).font(.caption).foregroundStyle(.secondary)
            }
        }
    }
}

// MARK: - AR ruler

struct RulerTool: View {
    @State private var distance: Double?
    @State private var points = 0
    @State private var resetToken = 0
    @Kept("ruler.saved") private var saved: [Double] = []

    var body: some View {
        ZStack(alignment: .bottom) {
            if ARWorldTrackingConfiguration.isSupported {
                ARRuler(distance: $distance, points: $points, resetToken: resetToken).ignoresSafeArea()
                Image(systemName: "plus").font(.title2.weight(.light)).foregroundStyle(.white).shadow(radius: 2)
                    .frame(maxWidth: .infinity, maxHeight: .infinity)
                VStack(spacing: 10) {
                    Text(label).font(.title2.weight(.semibold).monospacedDigit())
                        .padding(.horizontal, 16).padding(.vertical, 8).background(.regularMaterial, in: Capsule())
                    HStack {
                        Button("Clear") { resetToken += 1; distance = nil; points = 0 }.buttonStyle(.bordered)
                        if let d = distance {
                            Button("Keep") { saved.insert(d, at: 0) }.buttonStyle(.borderedProminent)
                        }
                    }
                    if !saved.isEmpty {
                        Text(saved.prefix(4).map { String(format: "%.2f m", $0) }.joined(separator: " · ")).font(.caption)
                            .padding(6).background(.regularMaterial, in: Capsule())
                    }
                }
                .padding(.bottom, 24)
            } else {
                ContentUnavailableView("AR isn't available", systemImage: "arkit", description: Text("This device can't track the world with its camera."))
            }
        }
        .navigationTitle("AR ruler")
        .navigationBarTitleDisplayMode(.inline)
    }

    private var label: String {
        if let d = distance { return String(format: "%.2f m  ·  %.1f ft", d, d * 3.28084) }
        return points == 0 ? "Aim at a point and tap" : "Tap the second point"
    }
}

private struct ARRuler: UIViewRepresentable {
    @Binding var distance: Double?
    @Binding var points: Int
    let resetToken: Int

    func makeCoordinator() -> Coordinator { Coordinator(self) }

    func makeUIView(context: Context) -> ARSCNView {
        let v = ARSCNView()
        let cfg = ARWorldTrackingConfiguration()
        cfg.planeDetection = [.horizontal, .vertical]
        v.session.run(cfg)
        v.automaticallyUpdatesLighting = true
        v.addGestureRecognizer(UITapGestureRecognizer(target: context.coordinator, action: #selector(Coordinator.tap(_:))))
        context.coordinator.view = v
        return v
    }

    func updateUIView(_ v: ARSCNView, context: Context) {
        context.coordinator.parent = self
        if context.coordinator.resetToken != resetToken {
            context.coordinator.resetToken = resetToken
            context.coordinator.clear()
        }
    }

    static func dismantleUIView(_ v: ARSCNView, coordinator: Coordinator) { v.session.pause() }

    final class Coordinator: NSObject {
        var parent: ARRuler
        var resetToken: Int
        weak var view: ARSCNView?
        private var marks: [SCNNode] = []

        init(_ p: ARRuler) {
            parent = p
            resetToken = p.resetToken
        }

        func clear() {
            marks.forEach { $0.removeFromParentNode() }
            marks = []
        }

        @objc func tap(_ g: UITapGestureRecognizer) {
            guard let v = view else { return }
            // Measure from the crosshair in the middle, which is steadier than the finger.
            let centre = CGPoint(x: v.bounds.midX, y: v.bounds.midY)
            guard let q = v.raycastQuery(from: centre, allowing: .estimatedPlane, alignment: .any),
                  let hit = v.session.raycast(q).first else { return }
            if marks.count >= 2 { clear() }
            let p = SCNVector3(hit.worldTransform.columns.3.x, hit.worldTransform.columns.3.y, hit.worldTransform.columns.3.z)
            let dot = SCNNode(geometry: SCNSphere(radius: 0.006))
            dot.geometry?.firstMaterial?.diffuse.contents = UIColor.systemBlue
            dot.position = p
            v.scene.rootNode.addChildNode(dot)
            marks.append(dot)
            if marks.count == 2 {
                let a = marks[0].position, b = marks[1].position
                let d = sqrt(pow(b.x - a.x, 2) + pow(b.y - a.y, 2) + pow(b.z - a.z, 2))
                let line = SCNNode(geometry: SCNCylinder(radius: 0.002, height: CGFloat(d)))
                line.geometry?.firstMaterial?.diffuse.contents = UIColor.white
                line.position = SCNVector3((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2)
                line.look(at: b, up: v.scene.rootNode.worldUp, localFront: SCNVector3(0, 1, 0))
                v.scene.rootNode.addChildNode(line)
                marks.append(line)
                parent.distance = Double(d)
            } else {
                parent.distance = nil
            }
            parent.points = min(marks.count, 2)
        }
    }
}
