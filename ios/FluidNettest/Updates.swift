import Foundation

/// Update checks: once a day at a random time (so not every install asks at once), against the
/// public GitHub releases list. Nothing about you or this device is sent: no ID, no settings, only
/// a plain request with a generic User-Agent. The default is to tell you; installing goes through
/// AltStore / SideStore (or TestFlight and the App Store, once they're available).
@MainActor
final class Updates: ObservableObject {
    static let repo = "Lin8x/FluidNettest"
    static let altSource = "https://raw.githubusercontent.com/Lin8x/FluidNettest/main/packaging/altstore/source.json"

    @Published var latest: String?
    @Published var latestURL: URL?
    @Published var checking = false
    @Published var error: String?
    @Published var auto: Bool = UserDefaults.standard.object(forKey: "updates.auto") as? Bool ?? true {
        didSet { UserDefaults.standard.set(auto, forKey: "updates.auto") }
    }
    @Published var beta: Bool = UserDefaults.standard.bool(forKey: "updates.beta") {
        didSet { UserDefaults.standard.set(beta, forKey: "updates.beta") }
    }

    var current: String { Bundle.main.object(forInfoDictionaryKey: "CFBundleShortVersionString") as? String ?? "0.0.0" }
    var available: Bool { latest.map { Updates.newer($0, than: current) } ?? false }

    private var nextCheck: Date {
        get { Date(timeIntervalSince1970: UserDefaults.standard.double(forKey: "updates.next")) }
        set { UserDefaults.standard.set(newValue.timeIntervalSince1970, forKey: "updates.next") }
    }

    /// Called when the app becomes active.
    func runIfDue() async {
        guard auto, Date() >= nextCheck else { return }
        await check()
    }

    func check() async {
        checking = true
        error = nil
        defer {
            checking = false
            // Next check in 24 hours plus up to 6 hours of jitter.
            nextCheck = Date().addingTimeInterval(86_400 + Double.random(in: 0...21_600))
        }
        do {
            var req = URLRequest(url: URL(string: "https://api.github.com/repos/\(Updates.repo)/releases?per_page=20")!)
            req.setValue("FluidNettest", forHTTPHeaderField: "User-Agent")
            req.setValue("application/vnd.github+json", forHTTPHeaderField: "Accept")
            req.cachePolicy = .reloadIgnoringLocalCacheData
            let (data, resp) = try await URLSession(configuration: .ephemeral).data(for: req)
            guard (resp as? HTTPURLResponse)?.statusCode == 200, let list = try JSONSerialization.jsonObject(with: data) as? [[String: Any]] else {
                throw Engine.Failure(message: "GitHub didn't answer. Try again later.")
            }
            let pick = list.first { r in (r["draft"] as? Bool) != true && (beta || (r["prerelease"] as? Bool) != true) }
            latest = (pick?["tag_name"] as? String).map { $0.hasPrefix("v") ? String($0.dropFirst()) : $0 }
            latestURL = (pick?["html_url"] as? String).flatMap(URL.init(string:))
        } catch {
            self.error = error.localizedDescription
        }
    }

    /// Semantic version comparison; a pre-release (0.2.0-beta.1) is older than its release.
    nonisolated static func newer(_ a: String, than b: String) -> Bool {
        func parts(_ v: String) -> ([Int], String) {
            let s = v.split(separator: "-", maxSplits: 1).map(String.init)
            return (s[0].split(separator: ".").map { Int($0) ?? 0 }, s.count > 1 ? s[1] : "")
        }
        let (x, xp) = parts(a), (y, yp) = parts(b)
        for i in 0..<max(x.count, y.count) {
            let l = i < x.count ? x[i] : 0, r = i < y.count ? y[i] : 0
            if l != r { return l > r }
        }
        if xp.isEmpty != yp.isEmpty { return xp.isEmpty }
        return xp.compare(yp, options: .numeric) == .orderedDescending
    }
}
