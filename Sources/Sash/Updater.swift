import AppKit
import SashCore

/// Keeps Sash up to date from its GitHub releases. A new version is fetched and checked in the background, and takes this
/// one's place when Sash quits, so windows never move because of it.
///
/// It only accepts an app signed with the same key as this one. macOS ties the Accessibility permission to that key too,
/// so the permission stays. A copy without a lasting signature, such as one you built yourself, only says what is new.
final class Updater: ObservableObject {
    enum State: Equatable {
        case idle, checking, newest, fetching(Version), ready(Version), failed(String)
        /// There is a newer one, but this copy cannot replace itself.
        case out(Version)
    }
    @Published private(set) var state = State.idle

    static let current = Bundle.main.object(forInfoDictionaryKey: "CFBundleShortVersionString") as? String ?? "dev"
    static func page(_ v: Version) -> URL { releases.appendingPathComponent("tag/v\(v)") }

    private static let releases: URL = {
        #if DEBUG
        if let u = ProcessInfo.processInfo.environment["SASH_UPDATE_URL"].flatMap(URL.init) { return u }
        #endif
        return Brand.repository.appendingPathComponent("releases")
    }()
    private let mine = Version(Updater.current)
    private let app = Bundle.main.bundleURL
    private let folder = Session.folder.appendingPathComponent("update")
    private var staged: URL { folder.appendingPathComponent("Sash.app") }
    private let work = DispatchQueue(label: "sash.update", qos: .utility)
    private var timer: Timer?
    private var restarting = false
    private let saved = UserDefaults.standard

    // MARK: When

    /// Looks once a day. Asking the clock every hour also works after a night asleep.
    func start(automatic: @escaping () -> Bool) {
        guard mine != nil, timer == nil else { return }
        let look = { [weak self] in
            guard let self, automatic(), Date().timeIntervalSince(self.saved.object(forKey: "updateChecked") as? Date ?? .distantPast) > 20 * 3600 else { return }
            self.check(asked: false)
        }
        let t = Timer(timeInterval: 3600, repeats: true) { _ in look() }
        t.tolerance = 600
        RunLoop.main.add(t, forMode: .common); timer = t
        // Something fetched before Sash last quit unexpectedly is still good.
        work.async {
            let v = self.version(of: self.staged)
            if let v, v > self.mine!, self.canReplace, self.isOurs(self.staged, v) { self.say(.ready(v)) } else { try? FileManager.default.removeItem(at: self.folder) }
        }
        DispatchQueue.main.asyncAfter(deadline: .now() + 20, execute: look)
    }

    func check(asked: Bool) {
        switch state { case .checking, .fetching, .ready: return; default: break }
        guard let mine else { if asked { state = .failed("This is a development build, so it does not update.") }; return }
        state = .checking
        // The page of the latest release sends you on to its version, so this needs no account and no list of releases.
        var r = URLRequest(url: Self.releases.appendingPathComponent("latest"), cachePolicy: .reloadIgnoringLocalCacheData, timeoutInterval: 20)
        r.httpMethod = "HEAD"; r.setValue("Sash", forHTTPHeaderField: "User-Agent")
        let session = URLSession(configuration: .ephemeral)
        session.dataTask(with: r) { _, response, _ in
            guard (response as? HTTPURLResponse)?.statusCode == 200, let v = response?.url.flatMap({ Version($0.lastPathComponent) }) else {
                return self.say(asked ? .failed("Could not reach GitHub.") : .idle)
            }
            self.saved.set(Date(), forKey: "updateChecked")
            if v <= mine { return self.say(asked ? .newest : .idle) }
            guard self.canReplace, self.saved.string(forKey: "updateRefused") != v.description else { return self.say(.out(v)) }
            self.say(.fetching(v))
            session.downloadTask(with: URLRequest(url: Self.releases.appendingPathComponent("download/v\(v)/Sash.dmg"))) { file, response, _ in
                // The file goes away when this returns, so unpack it here.
                guard let file, (response as? HTTPURLResponse)?.statusCode == 200 else { return self.say(asked ? .failed("The download did not finish.") : .idle) }
                self.say(self.work.sync { self.unpack(file, v) } ? .ready(v) : .out(v))
            }.resume()
            session.finishTasksAndInvalidate()
        }.resume()
    }

    private func say(_ s: State) { DispatchQueue.main.async { self.state = s } }

    #if DEBUG
    /// For `draw`: a state that only happens when something newer is out.
    func pretend(_ s: State) { state = s }
    #endif

    // MARK: What

    /// macOS runs a download that was never moved from a hidden read-only place, and some people cannot write to Applications.
    private var canReplace: Bool {
        app.pathExtension == "app" && !app.path.contains("/AppTranslocation/") && Self.key != nil
            && FileManager.default.isWritableFile(atPath: app.path) && FileManager.default.isWritableFile(atPath: app.deletingLastPathComponent().path)
    }

    /// Says "this app, signed with this certificate". Nil for a copy without a certificate, which any app could pass for.
    private static let key: SecRequirement? = {
        var me: SecStaticCode?, info: CFDictionary?, r: SecRequirement?
        guard SecStaticCodeCreateWithPath(Bundle.main.bundleURL as CFURL, [], &me) == errSecSuccess, let me,
              SecCodeCopySigningInformation(me, SecCSFlags(rawValue: kSecCSSigningInformation), &info) == errSecSuccess,
              (info as? [String: Any])?[kSecCodeInfoCertificates as String] as? [Any] != nil,
              SecCodeCopyDesignatedRequirement(me, [], &r) == errSecSuccess else { return nil }
        return r
    }()

    private func version(of a: URL) -> Version? {
        (NSDictionary(contentsOf: a.appendingPathComponent("Contents/Info.plist"))?["CFBundleShortVersionString"] as? String).flatMap(Version.init)
    }

    /// Whole, from us, and the version it was offered as, so an old release cannot be passed off as a new one.
    private func isOurs(_ a: URL, _ v: Version) -> Bool {
        var code: SecStaticCode?
        guard version(of: a) == v, let key = Self.key, SecStaticCodeCreateWithPath(a as CFURL, [], &code) == errSecSuccess, let code else { return false }
        return SecStaticCodeCheckValidity(code, SecCSFlags(rawValue: kSecCSCheckAllArchitectures | kSecCSCheckNestedCode | kSecCSStrictValidate), key) == errSecSuccess
    }

    private func unpack(_ dmg: URL, _ v: Version) -> Bool {
        let files = FileManager.default, disk = files.temporaryDirectory.appendingPathComponent("sash-\(UUID().uuidString)")
        try? files.removeItem(at: folder)
        guard (try? files.createDirectory(at: folder, withIntermediateDirectories: true)) != nil, (try? files.createDirectory(at: disk, withIntermediateDirectories: true)) != nil else { return false }
        defer { try? files.removeItem(at: disk) }
        // The download has no name that hdiutil knows, so say what it is.
        guard run("/usr/bin/hdiutil", ["attach", dmg.path, "-readonly", "-nobrowse", "-noautoopen", "-mountpoint", disk.path]) else { return false }
        defer { if !run("/usr/bin/hdiutil", ["detach", disk.path]) { _ = run("/usr/bin/hdiutil", ["detach", "-force", disk.path]) } }
        guard (try? files.copyItem(at: disk.appendingPathComponent("Sash.app"), to: staged)) != nil, isOurs(staged, v) else { try? files.removeItem(at: folder); return false }
        return true
    }

    private func run(_ tool: String, _ words: [String]) -> Bool {
        let p = Process()
        p.executableURL = URL(fileURLWithPath: tool); p.arguments = words; p.standardOutput = nil; p.standardError = nil
        guard (try? p.run()) != nil else { return false }
        p.waitUntilExit()
        return p.terminationStatus == 0
    }

    // MARK: Changing places

    func restart() { guard case .ready = state else { return }; restarting = true; NSApp.terminate(nil) }

    /// The last thing Sash does before it quits.
    func finish() {
        guard case .ready(let v) = state else { return }
        if isOurs(staged, v), (try? FileManager.default.replaceItemAt(app, withItemAt: staged, options: .usingNewMetadataOnly)) != nil {
            try? FileManager.default.removeItem(at: folder)
        } else { saved.set(v.description, forKey: "updateRefused") }   // Do not fetch it again every day. Offer the page instead.
        guard restarting else { return }
        let p = Process()
        p.executableURL = URL(fileURLWithPath: "/bin/sh")
        // Two copies never run at once, so the new one starts when this one has gone.
        p.arguments = ["-c", "while kill -0 \(getpid()) 2>/dev/null; do sleep 0.1; done; exec /usr/bin/open \"$@\"", "sh", app.path]
        #if DEBUG
        p.arguments! += ProcessInfo.processInfo.environment.filter { $0.key.hasPrefix("SASH_") }.flatMap { ["--env", "\($0.key)=\($0.value)"] }
        #endif
        try? p.run()
    }
}
