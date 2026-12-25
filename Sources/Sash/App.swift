import AppKit
import Combine
import SashCore
import ServiceManagement
import SwiftUI

final class AppController: NSObject, NSApplicationDelegate, ObservableObject {
    let store = ConfigStore()
    lazy var engine = Engine(store: store)
    let hotKeys = HotKeys()
    private let gestures = Gestures()
    private let server: ControlServer
    private var board: BoardController!
    private var settings: NSWindow?
    private var trustTimer: Timer?
    private var watching: Any?
    private var signals: [DispatchSourceSignal] = []

    @Published var trusted = AXIsProcessTrusted()
    @Published var pane = Pane.general
    @Published var stageManager = false
    @Published var rivals: [String] = []
    @Published var opensAtLogin = false
    @Published var loginError: String?
    @Published var cliMessage: String?

    init(server: ControlServer) {
        self.server = server
        super.init()
    }

    func applicationDidFinishLaunching(_: Notification) {
        #if DEBUG
        Milestones.mark("launch began")
        #endif
        board = BoardController(self)
        #if DEBUG
        Milestones.mark("menu-bar item")
        #endif
        store.onChange = { [weak self] old, new in
            guard let self else { return }
            self.engine.configChanged(old, new)
            self.refreshInput()
        }
        hotKeys.onCommand = { [weak self] in self?.perform($0) }
        gestures.onBegan = { [weak self] in self?.engine.swipeBegan() }
        gestures.onMoved = { [weak self] in self?.engine.swipeMoved(by: $0) }
        gestures.onEnded = { [weak self] in self?.engine.swipeEnded(velocity: $0) }
        gestures.onStep = { [weak self] in self?.engine.stepColumn($0) }
        watching = engine.$snapshot.map(\.running).removeDuplicates().sink { [weak self] on in
            self?.board.update(running: on)
            DispatchQueue.main.async { self?.refreshInput() }
        }
        for s in [SIGTERM, SIGINT] {
            signal(s, SIG_IGN)
            let source = DispatchSource.makeSignalSource(signal: s, queue: .main)
            source.setEventHandler { NSApp.terminate(nil) }
            source.resume(); signals.append(source)
        }
        if trusted { if store.config.startOnLaunch { engine.start() } } else { showSettings(.setup); waitForPermission() }
        // Last, so a command that arrived while starting finds everything in place.
        server.handle = { [weak self] in self?.answer($0) ?? "error: not ready\n" }
        #if DEBUG
        Milestones.mark("ready")
        #endif
    }

    func applicationWillTerminate(_: Notification) {
        engine.stop(wait: true)
        server.stop()
    }

    func applicationShouldHandleReopen(_: NSApplication, hasVisibleWindows _: Bool) -> Bool { showSettings(pane); return false }

    func application(_: NSApplication, open urls: [URL]) {
        for u in urls { if let c = Command(url: u) { perform(c) } }
    }

    @discardableResult
    private func perform(_ c: Command) -> Bool { engine.run(c) }

    private func answer(_ words: [String]) -> String {
        switch words.first {
        case "status":
            return trusted ? (engine.running ? "on\n" : "off\n") : "waiting for Accessibility permission\n"
        case "list":
            guard let d = try? JSONSerialization.data(withJSONObject: engine.describe(), options: [.prettyPrinted, .sortedKeys]) else { return "error: could not list windows\n" }
            return String(decoding: d, as: UTF8.self) + "\n"
        #if DEBUG
        case "test": return test(Array(words.dropFirst()))
        #endif
        case "board": board.toggle(); return ""
        case "settings":
            let name = words.dropFirst().joined(separator: " ").lowercased()
            showSettings(Pane.allCases.first { $0.rawValue.lowercased() == name } ?? pane)
            return ""
        default:
            guard let c = Command(words: words) else { return "error: unknown command\n" }
            if perform(c) { return "" }
            return engine.running ? "" : "error: Sash is off. Run: sashctl start\n"
        }
    }

    #if DEBUG
    /// Hooks for scripts/live-test.sh. Not compiled into release builds.
    private func test(_ w: [String]) -> String {
        switch w.first {
        case "scroll": return gestures.simulateScroll(steps: Int(w[1])!, dx: Double(w[2])!, option: w[3] == "option")
        case "mouse":
            let p = NSPoint(x: Double(w[2])!, y: Flip.height - Double(w[3])!), down = w[1] == "down"
            engine.pointerAt = { p }; engine.pointerHeld = { down }
            if !down { engine.mouseUp() }
        case "stats":
            let t = engine.tickStats
            return String(format: "%d %.3f %.3f\n", t.count, t.total / Double(max(t.count, 1)) * 1000, t.worst * 1000)
        case "collect": engine.collectTimings()
        case "timings": return engine.timingReport
        case "boot": return Milestones.report
        case "slow": return engine.slowTicks.joined(separator: "\n") + "\n"
        case "lock": Engine.pretendLocked = w[1] == "on"; engine.lockChanged()
        case "draw": return draw(w)
        default: return "error\n"
        }
        return ""
    }

    private var sketch: NSWindow?
    /// `draw board|PANE FILE [dark] [untrusted] [sample]`: renders a view in a window parked far off every display, which
    /// never comes forward or takes focus.
    private func draw(_ w: [String]) -> String {
        guard w.count > 2 else { return "error\n" }
        let onBoard = w[1] == "board", was = trusted
        if w.contains("untrusted") { trusted = false }
        if w.contains("sample") { engine.pretend() }
        if !onBoard {
            guard let p = Pane.allCases.first(where: { $0.rawValue.lowercased().replacingOccurrences(of: " ", with: "-") == w[1] }) else { return "error\n" }
            pane = p; refreshChecks()
        }
        let view: NSView = onBoard ? NSHostingView(rootView: BoardView(app: self, engine: engine, close: {}).environment(\.controlActiveState, .key))
            : NSHostingView(rootView: SettingsView(app: self, store: store, engine: engine).environment(\.controlActiveState, .key))
        let size = onBoard ? view.fittingSize : NSSize(width: 780, height: w.contains("tall") ? 2300 : 580)
        let win = NSWindow(contentRect: NSRect(origin: NSPoint(x: -20000, y: -20000), size: size), styleMask: .borderless, backing: .buffered, defer: false)
        win.isReleasedWhenClosed = false
        win.appearance = NSAppearance(named: w.contains("dark") ? .darkAqua : .aqua)
        // The real window's material does not draw off screen, so put a plain colour behind.
        let host = NSBox(frame: NSRect(origin: .zero, size: size))
        host.boxType = .custom; host.borderWidth = 0; host.fillColor = .windowBackgroundColor; host.contentViewMargins = .zero
        view.frame = host.bounds; view.autoresizingMask = [.width, .height]
        host.addSubview(view)
        win.contentView = host
        win.orderBack(nil)
        sketch = win
        DispatchQueue.main.asyncAfter(deadline: .now() + 0.8) { [self] in
            if let r = host.bitmapImageRepForCachingDisplay(in: host.bounds) {
                host.cacheDisplay(in: host.bounds, to: r)
                try? r.representation(using: .png, properties: [:])?.write(to: URL(fileURLWithPath: w[2]))
            }
            win.orderOut(nil); sketch = nil; trusted = was
        }
        return ""
    }
    #endif

    /// Shortcuts and gestures only exist while the strip does, so turning Sash off gives every key back.
    func refreshInput() {
        if engine.running { hotKeys.register(store.config) } else { hotKeys.unregister() }
        gestures.configure(store.config, on: engine.running)
        objectWillChange.send()
    }

    // MARK: Permission and checks

    func askForPermission() {
        _ = AXIsProcessTrustedWithOptions([kAXTrustedCheckOptionPrompt.takeUnretainedValue() as String: true] as CFDictionary)
        if let u = URL(string: "x-apple.systempreferences:com.apple.preference.security?Privacy_Accessibility") { NSWorkspace.shared.open(u) }
        waitForPermission()
    }

    private func waitForPermission() {
        guard trustTimer == nil else { return }
        trustTimer = Timer.scheduledTimer(withTimeInterval: 1, repeats: true) { [weak self] t in
            guard let self, AXIsProcessTrusted() else { return }
            t.invalidate(); self.trustTimer = nil
            self.trusted = true
            self.engine.start()
        }
    }

    func refreshChecks() {
        // Asks a system service, so not on the main thread.
        DispatchQueue.global(qos: .userInitiated).async { [weak self] in
            let on = SMAppService.mainApp.status == .enabled
            DispatchQueue.main.async { if let self, self.opensAtLogin != on { self.opensAtLogin = on } }
        }
        stageManager = UserDefaults(suiteName: "com.apple.WindowManager")?.bool(forKey: "GloballyEnabled") ?? false
        let known = ["com.knollsoft.Rectangle", "com.knollsoft.Hookshot", "com.crowdcafe.windowmagnet", "com.amethyst.Amethyst", "bobko.aerospace",
                     "com.koekeishiya.yabai", "com.divisiblebyzero.Spectacle", "com.manytricks.Moom", "com.hegenberg.BetterSnapTool", "com.lwouis.Swish",
                     "app.meetribbon.Ribbon", "com.MrKai77.Loop"]
        let names = ["yabai", "AeroSpace", "Amethyst", "Rectangle", "Magnet", "Ribbon", "OmniWM", "Paneru", "Loop", "Moom"]
        rivals = Set(NSWorkspace.shared.runningApplications.filter { known.contains($0.bundleIdentifier ?? "") || names.contains($0.localizedName ?? "") }.compactMap(\.localizedName)).sorted()
    }

    func open(_ pane: String) { if let u = URL(string: "x-apple.systempreferences:\(pane)") { NSWorkspace.shared.open(u) } }

    func openAtLogin(_ on: Bool) {
        opensAtLogin = on
        do { if on { try SMAppService.mainApp.register() } else { try SMAppService.mainApp.unregister() }; loginError = nil } catch {
            loginError = "macOS did not accept that: \(error.localizedDescription)"
        }
        refreshChecks()
    }

    /// Links the bundled tool into ~/.local/bin, which needs no administrator password.
    func installCLI() {
        guard let tool = Bundle.main.url(forAuxiliaryExecutable: "sashctl") else { cliMessage = "sashctl is missing from this copy of Sash."; return }
        let bin = FileManager.default.homeDirectoryForCurrentUser.appendingPathComponent(".local/bin"), link = bin.appendingPathComponent("sashctl")
        do {
            try FileManager.default.createDirectory(at: bin, withIntermediateDirectories: true)
            if (try? FileManager.default.destinationOfSymbolicLink(atPath: link.path)) != nil { try FileManager.default.removeItem(at: link) }
            try FileManager.default.createSymbolicLink(at: link, withDestinationURL: tool)
            cliMessage = "Installed at ~/.local/bin/sashctl. Add ~/.local/bin to your PATH if your shell cannot find it."
        } catch { cliMessage = "Could not install: \(error.localizedDescription)" }
    }

    // MARK: Settings window

    func showSettings(_ p: Pane) {
        pane = p
        refreshChecks()
        if settings == nil {
            let w = NSWindow(contentViewController: NSHostingController(rootView: SettingsView(app: self, store: store, engine: engine)))
            w.title = "Sash"; w.styleMask = [.titled, .closable, .miniaturizable, .resizable, .fullSizeContentView]
            w.setContentSize(NSSize(width: 780, height: 580)); w.center()
            w.isReleasedWhenClosed = false; w.delegate = self
            settings = w
        }
        #if DEBUG
        if ProcessInfo.processInfo.environment["SASH_SETTINGS_BEHIND"] != nil { settings?.orderBack(nil); return }
        #endif
        NSApp.activate()
        settings?.makeKeyAndOrderFront(nil)
    }
}

extension AppController: NSWindowDelegate {
    /// Settings is rarely open, so give its memory back.
    func windowWillClose(_: Notification) {
        DispatchQueue.main.async { self.settings?.contentViewController = nil; self.settings = nil }
    }
}
