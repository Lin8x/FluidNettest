import SwiftUI

struct SettingsView: View {
    @EnvironmentObject private var store: Store
    @EnvironmentObject private var updates: Updates
    @Environment(\.openURL) private var openURL

    var body: some View {
        NavigationStack {
            Form {
                Section {
                    LabeledContent("Version", value: updates.current)
                    LabeledContent("Engine", value: Engine.version)
                    if updates.available, let v = updates.latest {
                        Label("FluidNettest \(v) is available", systemImage: "arrow.down.circle.fill").foregroundStyle(Color.accentColor)
                        if let u = updates.latestURL { Link("What's new", destination: u) }
                    } else if let v = updates.latest {
                        Text("Up to date (latest is \(v))").foregroundStyle(.secondary)
                    }
                    if let e = updates.error { Text(e).foregroundStyle(.red) }
                    Button {
                        Task { await updates.check() }
                    } label: {
                        HStack { Text("Check for updates"); Spacer(); if updates.checking { ProgressView() } }
                    }
                    Toggle("Check daily", isOn: $updates.auto)
                    Toggle("Include beta versions", isOn: $updates.beta)
                } header: {
                    Text("Updates")
                } footer: {
                    Text("Checks the public GitHub release list once a day. Nothing about you or this device is sent.")
                }
                Section {
                    Button("Add the AltStore source") { open("altstore://source?url=\(Updates.altSource)") }
                    Button("Add the SideStore source") { open("sidestore://source?url=\(Updates.altSource)") }
                    LabeledContent("TestFlight", value: "Coming soon")
                    LabeledContent("App Store", value: "Coming soon")
                } header: {
                    Text("Install and update")
                } footer: {
                    Text("AltStore and SideStore install the unsigned app with your own Apple ID and update it from the source.")
                }
                AppIconSection()
                Section("Privacy") {
                    Text("Everything stays on this iPhone. No account, no telemetry, no crash reports. Your engagement is stored with iOS data protection and only leaves the device when you export it.")
                        .font(.footnote)
                }
                Section("About") {
                    Link("Source code (Apache-2.0)", destination: URL(string: "https://github.com/\(Updates.repo)")!)
                    Link("Report a problem", destination: URL(string: "https://github.com/\(Updates.repo)/issues")!)
                    Link("Security policy", destination: URL(string: "https://github.com/\(Updates.repo)/blob/main/SECURITY.md")!)
                }
                Section("Recent activity") {
                    if store.history.isEmpty { Text("Nothing run yet.").foregroundStyle(.secondary) }
                    ForEach(store.history.prefix(30)) { h in
                        VStack(alignment: .leading) {
                            HStack {
                                Image(systemName: h.ok ? "checkmark.circle" : "xmark.circle").foregroundStyle(h.ok ? .green : .red)
                                Text("\(h.tool) \(h.target)").font(.subheadline)
                            }
                            Text("\(h.summary) · \(h.time.formatted(date: .abbreviated, time: .shortened))").font(.caption).foregroundStyle(.secondary)
                        }
                    }
                }
            }
            .navigationTitle("Settings")
        }
    }

    private func open(_ s: String) {
        if let u = URL(string: s) { openURL(u) }
    }
}
