import SwiftUI

struct FindingsView: View {
    @EnvironmentObject private var store: Store
    @State private var filter = "open"
    @State private var search = ""

    private var shown: [Finding] {
        store.engagement.findings
            .filter { filter == "all" || $0.status == filter }
            .filter { search.isEmpty || "\($0.title) \($0.target) \($0.detail)".localizedCaseInsensitiveContains(search) }
            .sorted { (severities.firstIndex(of: $0.severity) ?? 9, -$0.updated) < (severities.firstIndex(of: $1.severity) ?? 9, -$1.updated) }
    }

    var body: some View {
        NavigationStack {
            List {
                Picker("Status", selection: $filter) {
                    Text("Open").tag("open")
                    Text("Fixed").tag("fixed")
                    Text("Accepted").tag("accepted")
                    Text("All").tag("all")
                }
                .pickerStyle(.segmented)
                .listRowBackground(Color.clear)
                if shown.isEmpty {
                    Text("No findings here. Run a check in the Toolkit and choose \"Add issues to findings\", or add one by hand.")
                        .foregroundStyle(.secondary)
                }
                ForEach(shown) { f in
                    NavigationLink {
                        FindingDetail(id: f.id)
                    } label: {
                        VStack(alignment: .leading, spacing: 3) {
                            HStack { SeverityBadge(severity: f.severity); Text(f.title).font(.subheadline.weight(.semibold)) }
                            Text(f.target).font(.caption).foregroundStyle(.secondary)
                        }
                    }
                    .swipeActions {
                        Button("Delete", role: .destructive) { store.engagement.findings.removeAll { $0.id == f.id }; store.touch() }
                        if f.status == "open" {
                            Button("Fixed") { setStatus(f.id, "fixed") }.tint(.green)
                        }
                    }
                }
            }
            .searchable(text: $search)
            .navigationTitle("Findings")
            .toolbar {
                ToolbarItem(placement: .primaryAction) {
                    Button {
                        let now = nowMs()
                        store.engagement.findings.insert(Finding(id: UUID().uuidString, title: "New finding", severity: "medium", created: now, updated: now), at: 0)
                        store.touch()
                    } label: { Image(systemName: "plus") }
                }
                ToolbarItem(placement: .secondaryAction) {
                    ShareLink(item: store.markdownReport(), preview: SharePreview("\(store.engagement.name) report")) {
                        Label("Share report (Markdown)", systemImage: "doc.text")
                    }
                }
            }
        }
    }

    private func setStatus(_ id: String, _ s: String) {
        if let i = store.engagement.findings.firstIndex(where: { $0.id == id }) {
            store.engagement.findings[i].status = s
            store.engagement.findings[i].updated = nowMs()
            store.touch()
        }
    }
}

private struct FindingDetail: View {
    let id: String
    @EnvironmentObject private var store: Store

    var body: some View {
        if let i = store.engagement.findings.firstIndex(where: { $0.id == id }) {
            let f = Binding(get: { store.engagement.findings[i] }, set: { v in
                var n = v
                n.updated = nowMs()
                store.engagement.findings[i] = n
                store.touch()
            })
            Form {
                Section {
                    TextField("Title", text: f.title)
                    Picker("Severity", selection: f.severity) { ForEach(severities, id: \.self) { Text($0.capitalized) } }
                    Picker("Status", selection: f.status) {
                        Text("Open").tag("open")
                        Text("Fixed").tag("fixed")
                        Text("Accepted").tag("accepted")
                        Text("False positive").tag("false-positive")
                    }
                    TextField("Target", text: f.target).textInputAutocapitalization(.never)
                }
                Section("Detail") { TextEditor(text: f.detail).frame(minHeight: 100) }
                Section("Fix") { TextEditor(text: f.fix).frame(minHeight: 80) }
                if !f.wrappedValue.evidence.isEmpty {
                    Section("Evidence") {
                        ForEach(Array(f.wrappedValue.evidence.enumerated()), id: \.offset) { _, e in
                            DisclosureGroup("\(e.tool) · \(Date(timeIntervalSince1970: e.time / 1000).formatted())") {
                                Text(e.text).font(.caption.monospaced()).textSelection(.enabled)
                                Text("SHA-256 \(e.sha256)").font(.caption2.monospaced()).foregroundStyle(.secondary)
                            }
                        }
                    }
                }
            }
            .navigationTitle("Finding")
            .navigationBarTitleDisplayMode(.inline)
        } else {
            Text("This finding was deleted.").foregroundStyle(.secondary)
        }
    }
}
