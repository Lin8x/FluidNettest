import SwiftUI

@main
struct FluidNettestApp: App {
    @StateObject private var store = Store()
    @StateObject private var updates = Updates()
    @Environment(\.scenePhase) private var phase

    var body: some Scene {
        WindowGroup {
            // One app for every window shape: see Layout.swift.
            AdaptiveRoot { _ in
                TabView {
                    ToolkitView().tabItem { Label("Toolkit", systemImage: "bolt") }
                    DiscoverView().tabItem { Label("Discover", systemImage: "network") }
                    FindingsView()
                        .tabItem { Label("Findings", systemImage: "exclamationmark.triangle") }
                        .badge(store.engagement.findings.filter { $0.status == "open" }.count)
                    EngagementView().tabItem { Label("Engagement", systemImage: "doc.text") }
                    SettingsView()
                        .tabItem { Label("Settings", systemImage: "gearshape") }
                        .badge(updates.available ? 1 : 0)
                }
                .adaptiveTabs()
            }
            .environmentObject(store)
            .environmentObject(updates)
            .onOpenURL { url in
                // Opening a .fnt file from Files or another app.
                guard url.isFileURL else { return }
                let ok = url.startAccessingSecurityScopedResource()
                defer { if ok { url.stopAccessingSecurityScopedResource() } }
                if let d = try? Data(contentsOf: url) { try? store.importData(d) }
            }
        }
        .onChange(of: phase) {
            if phase == .active { Task { await updates.runIfDue() } }
            if phase == .background { store.save() }
        }
    }
}
