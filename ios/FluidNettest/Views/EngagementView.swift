import SwiftUI
import UniformTypeIdentifiers

struct EngagementView: View {
    @EnvironmentObject private var store: Store
    @State private var include = ""
    @State private var exclude = ""
    @State private var authBy = ""
    @State private var importing = false
    @State private var message: String?
    @State private var confirmNew = false

    var body: some View {
        NavigationStack {
            Form {
                Section {
                    TextField("Name", text: $store.engagement.name)
                    TextField("Client or site (optional)", text: Binding(get: { store.engagement.client ?? "" }, set: { store.engagement.client = $0 }))
                }
                Section {
                    VStack(alignment: .leading) {
                        Text("In scope").font(.caption).foregroundStyle(.secondary)
                        TextEditor(text: $include).font(.callout.monospaced()).frame(minHeight: 80)
                    }
                    VStack(alignment: .leading) {
                        Text("Excluded").font(.caption).foregroundStyle(.secondary)
                        TextEditor(text: $exclude).font(.callout.monospaced()).frame(minHeight: 50)
                    }
                    Button("Save scope") { saveScope() }
                } header: {
                    Text("Scope")
                } footer: {
                    Text("One per line: 192.168.1.0/24, 10.0.0.5, 10.0.0.10-10.0.0.20 or *.example.com. Active checks outside the scope ask before they run.")
                }
                Section("Authorization") {
                    if let a = store.engagement.authorization {
                        LabeledContent("Authorized by", value: a.by)
                        Button("Clear", role: .destructive) { store.engagement.authorization = nil; store.touch() }
                    } else {
                        TextField("Who authorized this testing?", text: $authBy)
                        Button("Record authorization") {
                            store.engagement.authorization = Authorization(by: authBy, at: nowMs())
                            authBy = ""
                            store.touch()
                        }
                        .disabled(authBy.trimmingCharacters(in: .whitespaces).isEmpty)
                    }
                }
                Section("Saved hosts") {
                    if store.engagement.hosts.isEmpty { Text("Save devices from Discover with a swipe.").foregroundStyle(.secondary) }
                    ForEach(store.engagement.hosts) { h in
                        LabeledContent(h.name, value: h.address)
                    }
                    .onDelete { store.engagement.hosts.remove(atOffsets: $0); store.touch() }
                }
                Section {
                    ShareLink(item: EngagementFile(data: store.exportData(), name: store.engagement.name), preview: SharePreview("\(store.engagement.name).fnt")) {
                        Label("Export engagement file", systemImage: "square.and.arrow.up")
                    }
                    Button { importing = true } label: { Label("Open engagement file", systemImage: "folder") }
                    Button(role: .destructive) { confirmNew = true } label: { Label("Start a new engagement", systemImage: "plus") }
                } header: {
                    Text("Files and backup")
                } footer: {
                    Text("The .fnt file opens in FluidNettest on desktop and Android too. Keep a copy in Files or iCloud Drive as your backup.")
                }
                if let m = message { Section { Text(m) } }
            }
            .navigationTitle("Engagement")
            .onAppear(perform: load)
            .onChange(of: store.engagement.name) { store.touch() }
            .fileImporter(isPresented: $importing, allowedContentTypes: [UTType(filenameExtension: "fnt") ?? .json, .json]) { r in
                do {
                    let url = try r.get()
                    let ok = url.startAccessingSecurityScopedResource()
                    defer { if ok { url.stopAccessingSecurityScopedResource() } }
                    try store.importData(Data(contentsOf: url))
                    load()
                    message = "Opened \(store.engagement.name)."
                } catch {
                    message = error.localizedDescription
                }
            }
            .confirmationDialog("Start a new engagement?", isPresented: $confirmNew, titleVisibility: .visible) {
                Button("Start new", role: .destructive) {
                    store.engagement = .new()
                    KeptValues.forget()
                    load()
                }
            } message: {
                Text("Export this one first if you want to keep it. Its findings and hosts are replaced.")
            }
        }
    }

    private func load() {
        include = (store.engagement.scope?.include ?? []).joined(separator: "\n")
        exclude = (store.engagement.scope?.exclude ?? []).joined(separator: "\n")
    }

    private func saveScope() {
        let lines = { (s: String) in s.split(whereSeparator: \.isNewline).map { $0.trimmingCharacters(in: .whitespaces) }.filter { !$0.isEmpty } }
        store.engagement.scope = Scope(include: lines(include), exclude: lines(exclude))
        store.touch()
        message = "Scope saved."
    }
}
