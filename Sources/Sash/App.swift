import AppKit
import Combine
import SashCore
import ServiceManagement
import SwiftUI

final class AppController: NSObject, NSApplicationDelegate, ObservableObject {
    let store = ConfigStore()
    lazy var engine = Engine(store: store)
    let hotKeys = HotKeys()
    let updater = Updater()
    lazy var setups = Setups(engine, folder: store.url.deletingLastPathComponent())
    private lazy var map = MapController(self)
    private let gestures = Gestures()
    private let server: ControlServer
    private var board: BoardController!
    private var settings: NSWindow?
    private var feedback: FeedbackWindow?
    private var draft = FeedbackDraft()
    private var trustTimer: Timer?
    private var watching: Any?
    private var signals: [DispatchSourceSignal] = []

    @Published var trusted = AXIsProcessTrusted()
    @Published var pane = Pane.general
    /// The window shows the first-run picture instead of the settings.
    @Published var greeting = false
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
        if trusted { if store.config.startOnLaunch { engine.start() } } else { greeting = true; showSettings(.general); waitForPermission() }
        updater.start { [weak self] in self?.store.config.autoUpdate == true }
        // Last, so a command that arrived while starting finds everything in place.
        server.handle = { [weak self] in self?.answer($0) ?? "error: not ready\n" }
        #if DEBUG
        Milestones.mark("ready")
        #endif
    }

    func applicationWillTerminate(_: Notification) {
        engine.stop(wait: true)
        server.stop()
        updater.finish()
    }

    func applicationShouldHandleReopen(_: NSApplication, hasVisibleWindows _: Bool) -> Bool { if settings == nil { greeting = !trusted }; showSettings(pane); return false }

    func application(_: NSApplication, open urls: [URL]) {
        for u in urls { if let c = Command(url: u) { perform(c) } }
    }

    @discardableResult
    private func perform(_ c: Command) -> Bool {
        if c != .station { engine.dismissStation() }
        if c != .map { map.close() }
        switch c {
        case .station: return engine.callStation()
        case .map: return map.toggle()
        case .setup(let n): return setups.open(number: n)
        case .setupNamed(let n): return setups.open(named: n)
        default: setups.cancel(); return engine.run(c)
        }
    }

    func showMap() { _ = perform(.map) }

    /// `setup save NAME`, `setup delete NAME` and `setup list`. Only the command line can do these, never a link.
    private func setup(_ words: [String]) -> String? {
        let name = words.dropFirst(2).joined(separator: " ")
        switch words.count > 1 ? words[1].lowercased() : "list" {
        case "save":
            if name.isEmpty { return "error: give it a name, for example: sashctl setup save Morning\n" }
            return setups.save(name) ? "" : "error: \(setups.trouble ?? (engine.capture().isEmpty ? "there are no windows on screen to save" : "that name does not work. Use up to \(Setup.longestName) characters, and not only a number"))\n"
        case "delete": return setups.delete(name) ? "" : "error: \(setups.trouble ?? "there is no setup called \(name)")\n"
        case "list": setups.reload(); return setups.list.enumerated().map { "\($0 + 1)  \($1.name)  (\(Set($1.spots.map(\.name)).sorted().joined(separator: ", ")))\n" }.joined()
        default: return nil
        }
    }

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
            greeting = false
            showSettings(Pane.allCases.first { $0.rawValue.lowercased() == name } ?? pane)
            return ""
        case "feedback": giveFeedback(); return ""
        default:
            if words.first == "setup", let reply = setup(words) { return reply }
            guard let c = Command(words: words) else { return "error: unknown command\n" }
            if perform(c) { return "" }
            if words.first == "setup", trusted { return "error: there is no such setup. Run: sashctl setup list\n" }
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
            engine.pretendsPointer = true; engine.pointerAt = { p }; engine.pointerHeld = { down }
            if !down { engine.mouseUp() } else { engine.dragMoved() }
        case "spot": return engine.stationSpot(w[1], Int(w[2])!)
        case "screens": return engine.screensNow()
        case "press":
            guard let k = NSApp.windows.first(where: { $0 is KeyPanel && $0.isVisible && $0.isKeyWindow }) else { return "no panel has the keyboard\n" }
            for t in [NSEvent.EventType.keyDown, .keyUp] {
                if let e = NSEvent.keyEvent(with: t, location: .zero, modifierFlags: [], timestamp: ProcessInfo.processInfo.systemUptime, windowNumber: k.windowNumber, context: nil, characters: "", charactersIgnoringModifiers: "", isARepeat: false, keyCode: UInt16(w[1])!) { NSApp.postEvent(e, atStart: false) }
            }
        case "move": engine.moveOnMap(WindowID(w[1])!, Int(w[2])!)
        case "stats":
            let t = engine.tickStats
            return String(format: "%d %.3f %.3f\n", t.count, t.total / Double(max(t.count, 1)) * 1000, t.worst * 1000)
        case "collect": engine.collectTimings()
        case "timings": return engine.timingReport
        case "boot": return Milestones.report
        case "slow": return engine.slowTicks.joined(separator: "\n") + "\n"
        case "lock": Engine.pretendLocked = w[1] == "on"; engine.lockChanged()
        case "feedback": giveFeedback(); return feedback?.pretend(Array(w.dropFirst())) ?? "no window\n"
        case "update":
            if w.last == "check" { updater.check(asked: true) } else if w.last == "restart" { updater.restart() }
            return "\(Updater.current) \(updater.state)\n"
        case "draw": return draw(w)
        default: return "error\n"
        }
        return ""
    }

    private var sketch: NSWindow?
    /// `draw board|feedback|PANE FILE [dark] [untrusted] [greeting] [sample] [sent] [tall] [click=X,Y] [scroll=X,Y,DX]`: saves a picture of a view from a window that stays behind all others and
    /// never takes focus.
    private func draw(_ w: [String]) -> String {
        guard w.count > 2 else { return "error\n" }
        let popup: NSView? = w[1] == "map" ? { engine.pretend(); return MapController.picture(self, query: w.first { $0.hasPrefix("find:") }.map { String($0.dropFirst(5)) } ?? "") }()
            : w[1] == "overlays" ? { engine.pretend(); return engine.overlayPicture(called: w.contains("called")) }() : nil
        let onBoard = w[1] == "board", onForm = w[1] == "feedback", was = trusted
        greeting = w.contains("greeting")
        if w.contains("untrusted") { trusted = false }
        if w.contains("sample") { engine.pretend() }
        if w.contains("update"), let v = Version("1.3.0") { updater.pretend(.ready(v)) }
        let form = FeedbackDraft()
        if onForm, w.contains("sample") { form.pretend(sent: w.contains("sent")) }
        if !onBoard && !onForm && popup == nil {
            guard let p = Pane.allCases.first(where: { $0.rawValue.lowercased().replacingOccurrences(of: " ", with: "-") == w[1] }) else { return "error\n" }
            pane = p; refreshChecks()
        }
        let view: NSView = popup ?? (onBoard ? NSHostingView(rootView: BoardView(app: self, engine: engine, updater: updater, close: {}).environment(\.controlActiveState, .key))
            : onForm ? NSHostingView(rootView: FeedbackView(draft: form, close: {}).environment(\.controlActiveState, .key))
            : NSHostingView(rootView: SettingsView(app: self, store: store, engine: engine, updater: updater).environment(\.controlActiveState, .key)))
        let size = popup?.frame.size ?? (onBoard ? view.fittingSize : onForm ? FeedbackView.size : NSSize(width: 800, height: w.contains("tall") ? 2300 : 600))
        let win = NSWindow(contentRect: NSRect(origin: NSPoint(x: 60, y: 60), size: size), styleMask: .borderless, backing: .buffered, defer: false)
        win.isReleasedWhenClosed = false
        win.appearance = NSAppearance(named: w.contains("dark") || w[1] == "map" ? .darkAqua : .aqua)
        // The real window's material does not draw off screen, so put a plain colour behind.
        let host = NSBox(frame: NSRect(origin: .zero, size: size))
        host.boxType = .custom; host.borderWidth = 0; host.fillColor = .windowBackgroundColor; host.contentViewMargins = .zero
        view.frame = host.bounds; view.autoresizingMask = [.width, .height]
        host.addSubview(view)
        win.contentView = host
        win.orderBack(nil)
        sketch = win
        /// Clicks and scrolls go straight to the window, so the real pointer stays where it is.
        for a in w.dropFirst(3) where a.contains("=") {
            let n = a.split(separator: "=")[1].split(separator: ",").compactMap { Double($0) }, at = NSPoint(x: n[0], y: size.height - n[1])
            DispatchQueue.main.asyncAfter(deadline: .now() + 0.3) {
                if a.hasPrefix("click") {
                    for t in [NSEvent.EventType.leftMouseDown, .leftMouseUp] {
                        NSEvent.mouseEvent(with: t, location: at, modifierFlags: [], timestamp: ProcessInfo.processInfo.systemUptime, windowNumber: win.windowNumber, context: nil, eventNumber: 0, clickCount: 1, pressure: 1).map(win.sendEvent)
                    }
                } else if let c = CGEvent(scrollWheelEvent2Source: nil, units: .pixel, wheelCount: 2, wheel1: 0, wheel2: Int32(n[2]), wheel3: 0), let e = NSEvent(cgEvent: c) {
                    host.hitTest(at)?.scrollWheel(with: e)
                }
            }
        }
        DispatchQueue.main.asyncAfter(deadline: .now() + 0.8) { [self] in
            // Core Animation draws the scenery, so only the window server has the whole picture.
            let p = Process()
            p.executableURL = URL(fileURLWithPath: "/usr/sbin/screencapture"); p.arguments = ["-x", "-o", "-l\(win.windowNumber)", w[2]]
            p.terminationHandler = { _ in DispatchQueue.main.async { win.orderOut(nil); self.sketch = nil; self.trusted = was; self.greeting = false } }
            try? p.run()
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

    // MARK: Windows

    /// Opens the form with whatever was left in it.
    func giveFeedback() {
        guard FeedbackDraft.relay != nil else { NSWorkspace.shared.open(Brand.repository.appendingPathComponent("issues")); return }
        if feedback == nil {
            if draft.stage == .sent { draft = FeedbackDraft() }
            feedback = FeedbackWindow(draft)
            feedback?.delegate = self
        }
        bringForward(feedback)
    }

    private func bringForward(_ w: NSWindow?) {
        addMenu()
        #if DEBUG
        if ProcessInfo.processInfo.environment["SASH_SETTINGS_BEHIND"] != nil { w?.orderBack(nil); return }
        #endif
        NSApp.activate()
        w?.makeKeyAndOrderFront(nil)
    }

    /// Sash shows no menu bar, but without these items ⌘C, ⌘V and the rest do nothing in its text fields.
    private func addMenu() {
        guard NSApp.mainMenu == nil else { return }
        let bar = NSMenu(), edit = NSMenu(title: "Edit"), window = NSMenu(title: "Window")
        for (title, action, key) in [("Undo", Selector(("undo:")), "z"), ("Redo", Selector(("redo:")), "Z"), ("Cut", #selector(NSText.cut(_:)), "x"), ("Copy", #selector(NSText.copy(_:)), "c"),
                                     ("Paste", #selector(NSText.paste(_:)), "v"), ("Select All", #selector(NSText.selectAll(_:)), "a")] { edit.addItem(withTitle: title, action: action, keyEquivalent: key) }
        window.addItem(withTitle: "Close", action: #selector(NSWindow.performClose(_:)), keyEquivalent: "w")
        // The first menu is always the app's own.
        for m in [NSMenu(), edit, window] { let i = NSMenuItem(); i.submenu = m; bar.addItem(i) }
        NSApp.mainMenu = bar
    }

    func closeSettings() { settings?.close() }

    func showSettings(_ p: Pane) {
        pane = p
        refreshChecks()
        if settings == nil {
            let w = NSWindow(contentViewController: NSHostingController(rootView: SettingsView(app: self, store: store, engine: engine, updater: updater)))
            w.title = "Sash"; w.titleVisibility = .hidden; w.titlebarAppearsTransparent = true
            w.styleMask = [.titled, .closable, .miniaturizable, .resizable, .fullSizeContentView]
            w.setContentSize(NSSize(width: 800, height: 600)); w.center()
            w.isReleasedWhenClosed = false; w.delegate = self
            settings = w
        }
        bringForward(settings)
    }
}

extension AppController: NSWindowDelegate {
    /// These windows are rarely open, so give their memory back.
    func windowWillClose(_ n: Notification) {
        let closed = n.object as? NSWindow
        DispatchQueue.main.async {
            if closed === self.feedback { self.feedback?.contentView = nil; self.feedback = nil; if self.draft.stage == .sent { self.draft = FeedbackDraft() }; return }
            self.settings?.contentViewController = nil; self.settings = nil; self.greeting = false }
    }
}
