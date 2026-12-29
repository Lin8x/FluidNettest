import Foundation
import SwiftUI
import UniformTypeIdentifiers
import CryptoKit

// The engagement file, the same format as the desktop and Android app (format "fluidnettest",
// version 1), so an engagement exported here opens there and the other way round.

struct Scope: Codable, Equatable {
    var include: [String] = []
    var exclude: [String] = []
}

struct Authorization: Codable, Equatable {
    var by: String
    var note: String = ""
    var at: Double
}

struct HostRec: Codable, Identifiable, Equatable {
    var id: String
    var name: String
    var address: String
    var port: Int = 22
    var user: String = ""
    var auth: String = "none"
    var fingerprint: String?
    var mac: String?
    var tags: [String]?
    var notes: String?
}

struct Evidence: Codable, Equatable {
    var tool: String
    var time: Double
    var text: String
    var sha256: String
}

struct Finding: Codable, Identifiable, Equatable {
    var id: String
    var title: String
    var severity: String
    var status: String = "open"
    var target: String = ""
    var detail: String = ""
    var fix: String = ""
    var cvss: String?
    var cwe: String?
    var references: [String]?
    var source: String = "manual"
    var evidence: [Evidence] = []
    var created: Double
    var updated: Double
}

struct NoteRec: Codable, Identifiable, Equatable {
    var id: String
    var title: String
    var text: String
    var time: Double
}

struct Engagement: Codable, Equatable {
    var format = "fluidnettest"
    var version = 1
    var name: String
    var description: String?
    var client: String?
    var scope: Scope? = Scope()
    var authorization: Authorization?
    var created: String
    var modified: String
    var hosts: [HostRec] = []
    var findings: [Finding] = []
    var notes: [NoteRec] = []

    static func new(_ name: String = "My network") -> Engagement {
        let now = ISO8601DateFormatter().string(from: Date())
        return Engagement(name: name, created: now, modified: now)
    }
}

let severities = ["critical", "high", "medium", "low", "info"]

func nowMs() -> Double { Date().timeIntervalSince1970 * 1000 }

func severityColor(_ s: String) -> Color {
    switch s {
    case "critical": return Color(red: 0.69, green: 0.07, blue: 0.2)
    case "high": return .red
    case "medium": return .orange
    case "low": return Color(red: 0.7, green: 0.55, blue: 0)
    case "pass": return .green
    default: return .gray
    }
}

struct RunRecord: Codable, Identifiable {
    var id = UUID().uuidString
    var tool: String
    var target: String
    var time: Date
    var ok: Bool
    var summary: String
}

@MainActor
final class Store: ObservableObject {
    @Published var engagement: Engagement = .new() { didSet { scheduleSave() } }
    @Published var history: [RunRecord] = [] { didSet { scheduleSave() } }

    private var saveTask: Task<Void, Never>?
    private struct Saved: Codable {
        var engagement: Engagement
        var history: [RunRecord]
    }

    private var url: URL {
        let dir = FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0]
        try? FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true)
        return dir.appendingPathComponent("workspace.json")
    }

    init() {
        if let d = try? Data(contentsOf: url), let s = try? JSONDecoder().decode(Saved.self, from: d) {
            engagement = s.engagement
            history = s.history
        }
    }

    private func scheduleSave() {
        saveTask?.cancel()
        saveTask = Task { [weak self] in
            try? await Task.sleep(nanoseconds: 500_000_000)
            guard !Task.isCancelled else { return }
            self?.save()
        }
    }

    /// Saved with complete file protection: unreadable while the device is locked.
    func save() {
        guard let d = try? JSONEncoder().encode(Saved(engagement: engagement, history: Array(history.prefix(300)))) else { return }
        try? d.write(to: url, options: [.atomic, .completeFileProtection])
    }

    func touch() {
        engagement.modified = ISO8601DateFormatter().string(from: Date())
    }

    // MARK: hosts

    /// The found hosts that aren't in the engagement yet.
    func unsaved(_ found: [HostRec]) -> [HostRec] {
        found.filter { f in !engagement.hosts.contains { $0.address == f.address } }
    }

    /// Saves the hosts that aren't in the engagement yet and returns their ids.
    @discardableResult
    func saveHosts(_ found: [HostRec]) -> [String] {
        let new = unsaved(found)
        guard !new.isEmpty else { return [] }
        engagement.hosts.append(contentsOf: new)
        touch()
        return new.map(\.id)
    }

    /// Undoes a save, except for hosts that were filled in since.
    func removeUnfilledHosts(_ ids: [String]) {
        engagement.hosts.removeAll { ids.contains($0.id) && $0.user.isEmpty && ($0.notes ?? "").isEmpty }
        touch()
    }

    // MARK: scope

    /// True when every target is inside the engagement's scope (and none is excluded).
    func inScope(_ targets: [String]) -> Bool {
        let s = engagement.scope ?? Scope()
        if s.include.isEmpty { return false }
        return targets.allSatisfy { t in
            let h = Store.hostOf(t)
            return s.include.contains { Store.matches($0, h) } && !s.exclude.contains { Store.matches($0, h) }
        }
    }

    /// The host part of a target: a URL, host:port, [v6]:port or CIDR (its network address).
    static func hostOf(_ t: String) -> String {
        var s = t.trimmingCharacters(in: .whitespaces)
        if let r = s.range(of: "://") { s = String(s[r.upperBound...]) }
        if let i = s.firstIndex(where: { $0 == "/" || $0 == "?" || $0 == "#" }) { s = String(s[..<i]) }
        if s.hasPrefix("["), let e = s.firstIndex(of: "]") { return String(s[s.index(after: s.startIndex)..<e]).lowercased() }
        if s.filter({ $0 == ":" }).count == 1, let c = s.firstIndex(of: ":") { s = String(s[..<c]) }
        return s.lowercased()
    }

    static func ipv4(_ s: String) -> UInt32? {
        let p = s.split(separator: ".", omittingEmptySubsequences: false)
        guard p.count == 4 else { return nil }
        var v: UInt32 = 0
        for x in p {
            guard let n = UInt32(x), n <= 255 else { return nil }
            v = v << 8 | n
        }
        return v
    }

    static func matches(_ rule: String, _ host: String) -> Bool {
        let r = rule.trimmingCharacters(in: .whitespaces).lowercased()
        if r.isEmpty { return false }
        if r.hasPrefix("*.") { let base = String(r.dropFirst(2)); return host == base || host.hasSuffix("." + base) }
        if let slash = r.firstIndex(of: "/"), let net = ipv4(String(r[..<slash])), let bits = Int(r[r.index(after: slash)...]), (0...32).contains(bits), let ip = ipv4(host) {
            let mask: UInt32 = bits == 0 ? 0 : ~UInt32(0) << UInt32(32 - bits)
            return ip & mask == net & mask
        }
        if let dash = r.firstIndex(of: "-"), let a = ipv4(String(r[..<dash])), let b = ipv4(String(r[r.index(after: dash)...])), let ip = ipv4(host) {
            return ip >= a && ip <= b
        }
        return r == host
    }

    // MARK: findings

    func addFindings(_ checks: [Check], target: String, tool: String, evidence: String) -> Int {
        let real = checks.filter { $0.severity != "pass" && $0.severity != "info" }
        let now = nowMs()
        let ev = evidence.isEmpty ? [] : [Evidence(tool: tool, time: now, text: evidence, sha256: SHA256.hash(data: Data(evidence.utf8)).map { String(format: "%02x", $0) }.joined())]
        for c in real {
            if let i = engagement.findings.firstIndex(where: { $0.source == c.id && $0.target == target && $0.status == "open" }) {
                engagement.findings[i].detail = c.detail
                engagement.findings[i].evidence += ev
                engagement.findings[i].updated = now
            } else {
                engagement.findings.insert(Finding(id: UUID().uuidString, title: c.title, severity: c.severity, target: target, detail: c.detail, fix: c.fix, source: c.id, evidence: ev, created: now, updated: now), at: 0)
            }
        }
        if !real.isEmpty { touch() }
        return real.count
    }

    func record(_ tool: String, target: String, ok: Bool, summary: String) {
        history.insert(RunRecord(tool: tool, target: target, time: Date(), ok: ok, summary: summary), at: 0)
        if history.count > 300 { history.removeLast(history.count - 300) }
    }

    // MARK: files

    func exportData() -> Data {
        let e = JSONEncoder()
        e.outputFormatting = [.prettyPrinted, .sortedKeys]
        return (try? e.encode(engagement)) ?? Data()
    }

    func importData(_ d: Data) throws {
        let e = try JSONDecoder().decode(Engagement.self, from: d)
        guard e.format == "fluidnettest" else { throw Engine.Failure(message: "That isn't a FluidNettest engagement file.") }
        guard e.version <= 1 else { throw Engine.Failure(message: "This file was saved by a newer FluidNettest. Update the app to open it.") }
        engagement = e
        KeptValues.forget()
    }

    func markdownReport() -> String {
        let e = engagement
        var s = "# \(e.name)\n\n"
        if let c = e.client, !c.isEmpty { s += "Client: \(c)\n\n" }
        if let sc = e.scope, !sc.include.isEmpty { s += "Scope: \(sc.include.joined(separator: ", "))\n\n" }
        if let a = e.authorization { s += "Authorized by: \(a.by)\n\n" }
        let open = e.findings.filter { $0.status == "open" }
        s += "## Findings (\(open.count) open)\n\n"
        for sev in severities {
            for f in e.findings where f.severity == sev {
                s += "### [\(sev.uppercased())] \(f.title)\n\n- Target: \(f.target)\n- Status: \(f.status)\n\n\(f.detail)\n\n"
                if !f.fix.isEmpty { s += "**Fix:** \(f.fix)\n\n" }
            }
        }
        return s
    }
}

/// The engagement as a file for ShareLink / fileImporter.
struct EngagementFile: Transferable {
    let data: Data
    let name: String
    static var transferRepresentation: some TransferRepresentation {
        DataRepresentation(exportedContentType: .json) { $0.data }
            .suggestedFileName { "\($0.name).fnt" }
    }
}
