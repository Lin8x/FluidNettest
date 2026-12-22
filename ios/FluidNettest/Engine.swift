import Foundation

/// A JSON object from the engine.
typealias J = [String: Any]

/// Calls the shared Rust engine (crates/fnt-core, through the UniFFI bindings in Generated/).
/// Every tool takes and returns JSON, exactly like the desktop app and the server's Agent API.
enum Engine {
    struct Failure: LocalizedError {
        let message: String
        var errorDescription: String? { message }
    }

    static func run(_ tool: String, _ args: J) async throws -> Any {
        let data = try JSONSerialization.data(withJSONObject: args)
        let json = String(decoding: data, as: UTF8.self)
        // runTool blocks while the check runs, so keep it off the main thread.
        let out = await Task.detached(priority: .userInitiated) { () -> String in
            runTool(name: tool, argsJson: json)
        }.value
        guard let obj = try JSONSerialization.jsonObject(with: Data(out.utf8)) as? J else {
            throw Failure(message: "The engine returned something unexpected.")
        }
        if let e = obj["error"] as? String { throw Failure(message: e) }
        return obj["ok"] ?? NSNull()
    }

    static var version: String { engineVersion() }

    /// Tools that send traffic to other machines; they're checked against the engagement's scope.
    static let active: Set<String> = ["ping", "ports", "tls", "http", "http_review", "discover", "banner", "traceroute", "default_creds"]
}

extension Dictionary where Key == String, Value == Any {
    func str(_ k: String) -> String {
        if let s = self[k] as? String { return s }
        if let n = self[k] as? NSNumber { return n.stringValue }
        return ""
    }
    func int(_ k: String) -> Int? { (self[k] as? NSNumber)?.intValue }
    func bool(_ k: String) -> Bool { (self[k] as? Bool) ?? false }
    func arr(_ k: String) -> [J] { (self[k] as? [Any])?.compactMap { $0 as? J } ?? [] }
    func strings(_ k: String) -> [String] { (self[k] as? [Any])?.compactMap { $0 as? String } ?? [] }
    /// Arrays of [key, value] pairs (headers, RDAP events).
    func pairs(_ k: String) -> [(String, String)] {
        (self[k] as? [Any])?.compactMap { p in
            guard let a = p as? [Any], a.count == 2 else { return nil }
            return ("\(a[0])", "\(a[1])")
        } ?? []
    }
}

/// One result of a check, as every tool reports them.
struct Check: Identifiable, Hashable {
    let id: String
    let title: String
    let severity: String
    let detail: String
    let fix: String

    init(_ d: J) {
        id = d.str("id")
        title = d.str("title")
        severity = d.str("severity")
        detail = d.str("detail")
        fix = d.str("fix")
    }

    static func list(_ d: J) -> [Check] { d.arr("checks").map(Check.init) }
}

func prettyJSON(_ v: Any) -> String {
    guard JSONSerialization.isValidJSONObject(v),
          let d = try? JSONSerialization.data(withJSONObject: v, options: [.prettyPrinted, .sortedKeys]) else { return "\(v)" }
    return String(decoding: d, as: UTF8.self)
}
