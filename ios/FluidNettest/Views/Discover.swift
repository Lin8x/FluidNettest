import SwiftUI

struct DiscoverView: View {
    @EnvironmentObject private var store: Store
    @State private var targets = ""
    @State private var networks: [J] = []

    var body: some View {
        NavigationStack {
            ToolForm("Discover", tool: "discover",
                     note: "Finds devices by trying common ports on every address. Leave it empty for this iPhone's Wi-Fi network. iOS asks once for local network access. Bonjour and UPnP discovery need an Apple entitlement this build doesn't have yet, so names come from reverse DNS.",
                     args: { ["targets": targets.trimmingCharacters(in: .whitespaces), "mdns": false, "ssdp": false, "names": true] },
                     targets: { targets.isEmpty ? networks.map { $0.str("cidr") } : [targets] },
                     summary: { "\($0.arr("devices").count) devices" }) {
                TextField(networks.first.map { "This network (\($0.str("cidr")))" } ?? "192.168.1.0/24", text: $targets)
                    .textInputAutocapitalization(.never).autocorrectionDisabled().keyboardType(.numbersAndPunctuation)
            } output: { r in
                let devices = r.arr("devices")
                Section("\(devices.count) devices · \(r.str("scanned")) addresses checked") {
                    if devices.isEmpty { Text("Nothing answered.").foregroundStyle(.secondary) }
                    ForEach(Array(devices.enumerated()), id: \.offset) { _, d in
                        DeviceRow(d: d)
                    }
                }
            }
            .task {
                if let r = try? await Engine.run("local_networks", [:]) as? [Any] {
                    networks = r.compactMap { $0 as? J }.filter { !$0.str("cidr").contains(":") }
                }
            }
        }
    }
}

private struct DeviceRow: View {
    let d: J
    @EnvironmentObject private var store: Store
    var saved: Bool { store.engagement.hosts.contains { $0.address == d.str("ip") } }

    var body: some View {
        VStack(alignment: .leading, spacing: 3) {
            HStack {
                Text(d.str("hostname").isEmpty ? d.str("ip") : d.str("hostname")).font(.headline)
                Spacer()
                Text(d.str("kind")).font(.caption).foregroundStyle(.secondary)
            }
            Text([d.str("ip"), d.str("vendor")].filter { !$0.isEmpty }.joined(separator: " · ")).font(.caption).foregroundStyle(.secondary)
            let ports = (d["ports"] as? [Any])?.map { "\($0)" } ?? []
            if !ports.isEmpty { Text("Open: \(ports.joined(separator: ", "))").font(.caption.monospaced()) }
        }
        .swipeActions {
            Button(saved ? "Saved" : "Save host") {
                guard !saved else { return }
                store.engagement.hosts.append(HostRec(id: UUID().uuidString, name: d.str("hostname").isEmpty ? d.str("ip") : d.str("hostname"), address: d.str("ip"), mac: d.str("mac").isEmpty ? nil : d.str("mac")))
                store.touch()
            }
            .tint(.accentColor)
        }
    }
}
