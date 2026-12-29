import SwiftUI
import UIKit

/// What was typed into a tool and what it found, kept while you're somewhere else in the app.
/// In memory only.
final class KeptValues: ObservableObject {
    static let shared = KeptValues()
    @Published fileprivate var values: [String: Any] = [:]

    /// Another engagement was opened: nothing from the one before may show up in it.
    @MainActor
    static func forget() {
        shared.values = [:]
        Runner.kept = [:]
    }
}

/// Like `@State`, but the value is still there when you come back to the screen.
@propertyWrapper
struct Kept<Value>: DynamicProperty {
    @ObservedObject private var store = KeptValues.shared
    private let key: String
    private let initial: Value

    init(wrappedValue: Value, _ key: String) {
        self.key = key
        initial = wrappedValue
    }

    var wrappedValue: Value {
        get { store.values[key] as? Value ?? initial }
        nonmutating set { store.values.updateValue(newValue, forKey: key) }
    }

    var projectedValue: Binding<Value> {
        Binding(get: { wrappedValue }, set: { wrappedValue = $0 })
    }
}

/// Asks iOS for time to finish when the app goes to the background. iOS gives about half a minute.
@MainActor
final class FinishingTime {
    private var id = UIBackgroundTaskIdentifier.invalid

    init(_ name: String) {
        id = UIApplication.shared.beginBackgroundTask(withName: name) { [weak self] in
            MainActor.assumeIsolated { self?.end() }
        }
    }

    func end() {
        guard id != .invalid else { return }
        UIApplication.shared.endBackgroundTask(id)
        id = .invalid
    }
}

/// Runs one tool and keeps its result. The run goes on when you leave the screen.
@MainActor
final class Runner: ObservableObject {
    fileprivate static var kept: [String: Runner] = [:]

    /// The runner of one tool, the same one every time its screen opens.
    static func of(_ id: String) -> Runner {
        if let r = kept[id] { return r }
        let r = Runner()
        kept[id] = r
        return r
    }

    @Published var busy = false
    @Published var result: J?
    @Published var error: String?

    func run(_ tool: String, _ args: J, target: String, store: Store, summary: (J) -> String) async {
        busy = true
        error = nil
        let time = FinishingTime(tool)
        defer {
            busy = false
            time.end()
        }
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
    @ObservedObject private var runner: Runner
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
        runner = Runner.of(title)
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
