import SwiftUI

/// Runs one tool and keeps its result for the screen.
@MainActor
final class Runner: ObservableObject {
    @Published var busy = false
    @Published var result: J?
    @Published var error: String?

    func run(_ tool: String, _ args: J, target: String, store: Store, summary: (J) -> String) async {
        busy = true
        error = nil
        defer { busy = false }
        do {
            let r = try await Engine.run(tool, args)
            let d = (r as? J) ?? ["value": r]
            result = d
            store.record(tool, target: target, ok: true, summary: summary(d))
        } catch {
            result = nil
            self.error = error.localizedDescription
            store.record(tool, target: target, ok: false, summary: error.localizedDescription)
        }
    }
}

/// The frame every tool screen uses: inputs, a run button, the scope check, errors and results.
struct ToolForm<Inputs: View, Output: View>: View {
    let title: String
    let tool: String
    let note: String
    let canRun: Bool
    let args: () -> J
    let targets: () -> [String]
    let summary: (J) -> String
    let inputs: () -> Inputs
    let output: (J) -> Output

    @EnvironmentObject private var store: Store
    @StateObject private var runner = Runner()
    @State private var confirmScope = false

    init(_ title: String, tool: String, note: String, canRun: Bool = true, args: @escaping () -> J, targets: @escaping () -> [String],
         summary: @escaping (J) -> String = { _ in "Done" }, @ViewBuilder inputs: @escaping () -> Inputs, @ViewBuilder output: @escaping (J) -> Output) {
        self.title = title
        self.tool = tool
        self.note = note
        self.canRun = canRun
        self.args = args
        self.targets = targets
        self.summary = summary
        self.inputs = inputs
        self.output = output
    }

    var body: some View {
        Form {
            Section {
                inputs()
            } footer: {
                Text(note)
            }
            Section {
                Button {
                    start(force: false)
                } label: {
                    HStack {
                        Text("Run")
                        Spacer()
                        if runner.busy { ProgressView() }
                    }
                }
                .disabled(runner.busy || !canRun)
            }
            if let e = runner.error {
                Section {
                    Label(e, systemImage: "exclamationmark.triangle").foregroundStyle(.red)
                }
            }
            if let r = runner.result {
                output(r)
                Section {
                    DisclosureGroup("Raw result") {
                        Text(prettyJSON(r)).font(.system(.caption, design: .monospaced)).textSelection(.enabled)
                    }
                }
            }
        }
        .navigationTitle(title)
        .navigationBarTitleDisplayMode(.inline)
        .alert(store.engagement.scope?.include.isEmpty ?? true ? "No scope set for this engagement" : "Outside this engagement's scope", isPresented: $confirmScope) {
            Button("I'm authorized, run it", role: .destructive) { start(force: true) }
            Button("Cancel", role: .cancel) {}
        } message: {
            Text("\(targets().prefix(5).joined(separator: ", ")) isn't in the scope of \"\(store.engagement.name)\". Only test networks and systems you own or have written permission to test.")
        }
    }

    private func start(force: Bool) {
        let t = targets()
        if Engine.active.contains(tool) && !force && !t.isEmpty && !store.inScope(t) {
            confirmScope = true
            return
        }
        Task { await runner.run(tool, args(), target: t.first ?? "", store: store, summary: summary) }
    }
}

struct SeverityBadge: View {
    let severity: String
    var body: some View {
        Text(severity.uppercased())
            .font(.caption2.weight(.bold))
            .padding(.horizontal, 6)
            .padding(.vertical, 2)
            .background(severityColor(severity), in: Capsule())
            .foregroundStyle(.white)
    }
}

/// A tool's checks, with "Add to findings".
struct ChecksSection: View {
    let checks: [Check]
    let target: String
    let tool: String
    let evidence: String
    @EnvironmentObject private var store: Store
    @State private var added: Int?

    var body: some View {
        Section {
            ForEach(checks) { c in
                VStack(alignment: .leading, spacing: 4) {
                    HStack(alignment: .firstTextBaseline) {
                        SeverityBadge(severity: c.severity)
                        Text(c.title).font(.subheadline.weight(.semibold))
                    }
                    if !c.detail.isEmpty { Text(c.detail).font(.footnote).foregroundStyle(.secondary) }
                    if !c.fix.isEmpty { Text("Fix: \(c.fix)").font(.footnote) }
                }
                .padding(.vertical, 2)
            }
            if checks.contains(where: { $0.severity != "pass" && $0.severity != "info" }) {
                Button(added == nil ? "Add issues to findings" : "Added \(added!) to findings") {
                    added = store.addFindings(checks, target: target, tool: tool, evidence: evidence)
                }
                .disabled(added != nil)
            }
        } header: {
            Text("Checks")
        }
    }
}

struct KV: View {
    let key: String
    let value: String
    init(_ key: String, _ value: String) {
        self.key = key
        self.value = value
    }
    var body: some View {
        if !value.isEmpty {
            LabeledContent(key) {
                Text(value).textSelection(.enabled).multilineTextAlignment(.trailing)
            }
        }
    }
}
