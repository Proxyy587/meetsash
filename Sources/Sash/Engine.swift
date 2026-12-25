import AppKit
import SashCore

/// A strip belongs to one display and one macOS Space, so Mission Control keeps working as usual.
struct StripKey: Hashable { var display: String; var space: UInt64 }

final class ManagedWindow {
    enum State { case tiled, floating, away }   // away: minimized, hidden or in native full screen
    let id: WindowID
    let app: AppProxy
    var title: String
    var state: State
    var key: StripKey
    /// Where the window was before Sash touched it.
    var original: Rect
    /// Last frame sent to the app.
    var written: Rect?
    var retries = 0
    var sizeRetries = 0
    /// Slot to return to after being minimized, hidden or full screen.
    var returnIndex: Int?
    var returnWidth: ColumnWidth?
    init(_ i: WindowInfo, app: AppProxy, state: State, key: StripKey) {
        id = i.id; self.app = app; title = i.title; self.state = state; self.key = key; original = i.frame
    }
}

private final class StripState {
    var strip: Strip
    var slots: [WindowID: Strip.Slot] = [:]
    var scroll = Spring(0)
    /// Leftover distance from a window's previous spot, eased to zero after a rearrangement.
    var drift: [WindowID: (x: Spring, y: Spring)] = [:]
    var raw: [WindowID: Rect] = [:]
    var shown: [WindowID: Strip.Placement] = [:]
    var swiping = false
    /// Distance the picture still trails the fingers, which evens out trackpad events that arrive irregularly.
    var trail = 0.0
    /// Where the row is drawn right now.
    var position: Double { scroll.value + trail }
    var settled = true
    init(_ s: Strip) { strip = s }
}

struct DisplayInfo { var id: String; var screen: NSScreen; var full: Rect; var area: Rect }

/// What the menu-bar board and Settings show.
struct Snapshot: Equatable {
    struct Item: Equatable, Identifiable { var id: WindowID; var pid: pid_t; var title: String }
    var running = false
    var items: [Item] = []
    var focused: WindowID?
    var ratio: Double?
    var grid: GridShape?
    var floating = false
    var unmanageable: [String] = []
}

/// Keeps real windows in line with the layout model. Lives on the main thread; anything that talks to another
/// app happens on that app's own queue.
final class Engine: NSObject, ObservableObject {
    @Published private(set) var snapshot = Snapshot()

    private let store: ConfigStore
    private var config: Config { store.config }
    private(set) var running = false
    private var apps: [pid_t: AppProxy] = [:]
    private var windows: [WindowID: ManagedWindow] = [:]
    private var strips: [StripKey: StripState] = [:]
    private var displays: [DisplayInfo] = []
    private var visible: [String: StripKey] = [:]      // display -> strip on screen
    private var focused: WindowID?
    private var lastKey: StripKey?
    private var forcedFloat = Set<WindowID>()
    private var forcedTile = Set<WindowID>()
    private var unmanageable = Set<String>()

    private var ticker: CADisplayLink?
    private var lastTick = 0.0
    /// Apps with a visible window in motion. The next step waits for all of them, so neighbours never drift apart.
    private var pace: [pid_t: AppProxy] = [:]
    /// Apps that fell too far behind to wait for, until they catch up.
    /// Windows Sash has moved at least once.
    private var touched = Set<WindowID>()
    private var excused = Set<pid_t>()
    private var focusedAt = 0.0
    /// Moves sent right at a screen refresh land on either side of it at random, which leaves neighbours one refresh
    /// apart. Sent half a refresh later, they show up together.
    private var beat = 0.0
    /// Focus waiting for the row to come to rest.
    private var heldFocus: (id: WindowID, ticket: Int, since: Double)?
    /// Long enough to cover the freeze many apps have while focus changes hands: pausing together looks calmer than coming apart.
    private static let patience = 0.15, patienceWhileFocusing = 0.35
    /// Original frames outlive the window records, which can be dropped and found again.
    private var originals: [WindowID: Session.Original] = [:]
    private var tickerDisplay = ""
    private var animating: Bool { ticker?.isPaused == false }

    private var focusTicket = 0
    private var focusTarget: (id: WindowID, until: Double)?
    private var handled: WindowID?                      // window being dragged or resized by hand
    private var mouseUpAt = 0.0
    private var monitors: [Any] = []
    private var verifyPending = false
    private var savePending = false
    private var publishPending = false
    private var boot: [(AppProxy, [WindowInfo], WindowID?)]?
    private var bootWaiting = Set<pid_t>()
    /// Apps that had not answered when the first row was laid out. Their windows still get their proper place.
    private var latecomers: (pids: Set<pid_t>, session: Session?) = ([], nil)
    /// macOS "Reduce motion": windows go straight to their places.
    private var reduceMotion = NSWorkspace.shared.accessibilityDisplayShouldReduceMotion
    private var animationMs: Double { reduceMotion ? 0 : config.animationMs }

    private let border = FocusBorder()
    private let shade = DimShade()
    private let miniMap = MiniMap()
    private var tabBars: [WindowID: TabBar] = [:]

    /// Limits Sash to certain apps, for trying it out: SASH_ONLY=com.apple.TextEdit,com.apple.Notes
    private let only = ProcessInfo.processInfo.environment["SASH_ONLY"].map { Set($0.split(separator: ",").map(String.init)) }

    init(store: ConfigStore) { self.store = store; super.init() }

    // Replaceable so tests can drag windows without taking the real pointer.
    var pointerHeld: () -> Bool = { NSEvent.pressedMouseButtons & 1 != 0 }
    var pointerAt: () -> NSPoint = { NSEvent.mouseLocation }
    private(set) var tickStats = (count: 0, total: 0.0, worst: 0.0)
    private(set) var slowTicks: [String] = []

    private var now: Double { CACurrentMediaTime() }

    // MARK: Starting and stopping

    func start() {
        guard !running, AXIsProcessTrusted() else { return }
        running = true
        AXUIElementSetMessagingTimeout(AXUIElementCreateSystemWide(), 1)
        refreshDisplays()
        styleOverlays()
        let w = NSWorkspace.shared.notificationCenter
        w.addObserver(self, selector: #selector(appLaunched), name: NSWorkspace.didLaunchApplicationNotification, object: nil)
        w.addObserver(self, selector: #selector(appQuit), name: NSWorkspace.didTerminateApplicationNotification, object: nil)
        w.addObserver(self, selector: #selector(appActivated), name: NSWorkspace.didActivateApplicationNotification, object: nil)
        w.addObserver(self, selector: #selector(appHidden), name: NSWorkspace.didHideApplicationNotification, object: nil)
        w.addObserver(self, selector: #selector(appHidden), name: NSWorkspace.didUnhideApplicationNotification, object: nil)
        w.addObserver(self, selector: #selector(spaceChanged), name: NSWorkspace.activeSpaceDidChangeNotification, object: nil)
        w.addObserver(self, selector: #selector(screensChanged), name: NSWorkspace.didWakeNotification, object: nil)
        for n in [NSWorkspace.screensDidSleepNotification, NSWorkspace.screensDidWakeNotification,
                  NSWorkspace.sessionDidResignActiveNotification, NSWorkspace.sessionDidBecomeActiveNotification] {
            w.addObserver(self, selector: #selector(lockChanged), name: n, object: nil)
        }
        for n in ["com.apple.screenIsLocked", "com.apple.screenIsUnlocked"] {
            DistributedNotificationCenter.default().addObserver(self, selector: #selector(lockChanged), name: .init(n), object: nil, suspensionBehavior: .deliverImmediately)
        }
        w.addObserver(self, selector: #selector(motionChanged), name: NSWorkspace.accessibilityDisplayOptionsDidChangeNotification, object: nil)
        motionChanged()
        frozen = Self.screenIsUnavailable
        NotificationCenter.default.addObserver(self, selector: #selector(screensChanged), name: NSApplication.didChangeScreenParametersNotification, object: nil)
        if let m = NSEvent.addGlobalMonitorForEvents(matching: .leftMouseUp, handler: { [weak self] _ in self?.mouseUp() }) { monitors.append(m) }
        updateHoverMonitor()

        // Collect every app's windows first, so the starting row follows the order they already have on screen.
        // Each app answers on its own queue. A stuck one is left behind and joins when it wakes up.
        boot = []
        for a in NSWorkspace.shared.runningApplications { add(a) }
        bootWaiting = Set(apps.keys)
        DispatchQueue.main.asyncAfter(deadline: .now() + 1.2) { [weak self] in self?.finishBoot() }
        if apps.isEmpty { finishBoot() }
        if frozen { lockChanged() }
        publish()
    }

    @objc private func motionChanged() { reduceMotion = NSWorkspace.shared.accessibilityDisplayShouldReduceMotion }

    /// Hands every window back its original frame.
    func stop(wait: Bool = false) {
        guard running else { return }
        saveSession(clean: true)
        running = false
        boot = nil; latecomers = ([], nil)
        ticker?.invalidate(); ticker = nil
        pace = [:]; excused = []
        NSWorkspace.shared.notificationCenter.removeObserver(self)
        NotificationCenter.default.removeObserver(self)
        DistributedNotificationCenter.default().removeObserver(self)
        monitors.forEach(NSEvent.removeMonitor); monitors = []; hoverMonitor = nil
        border.hide(); shade.hide(); miniMap.hideNow()
        tabBars.values.forEach { $0.hide() }; tabBars = [:]

        let group = DispatchGroup()
        for (pid, app) in apps {
            var frames: [WindowID: Rect] = [:]
            for w in windows.values where w.app.pid == pid && touched.contains(w.id) { frames[w.id] = onScreen(w.original) }
            if !frames.isEmpty { app.restore(frames, group: group) }
        }
        if wait { _ = group.wait(timeout: .now() + 1.5) }
        let old = Array(apps.values)
        apps = [:]; windows = [:]; strips = [:]; visible = [:]; touched = []; originals = [:]; focused = nil; lastKey = nil; handled = nil
        group.notify(queue: .main) { old.forEach { $0.stop() } }
        publish()
    }

    /// Nudges a frame back into view, in case its display is gone.
    private func onScreen(_ r: Rect) -> Rect {
        guard let d = display(for: r) else { return r }
        if d.area.intersects(r), r.x >= d.area.x - 1, r.maxX <= d.area.maxX + 1 { return r }
        let w = min(r.w, d.area.w), h = min(r.h, d.area.h)
        return Rect(min(max(r.x, d.area.x), d.area.maxX - w), min(max(r.y, d.area.y), d.area.maxY - h), w, h)
    }

    func configChanged(_ old: Config, _ new: Config) {
        guard running else { return }
        styleOverlays(); updateHoverMonitor()
        if old.layout != new.layout {
            for k in strips.keys { change(k) { $0.options = new.layout; $0.reveal() } }
        }
        if old.apps != new.apps {
            forcedFloat = []; forcedTile = []; unmanageable = []
            for w in windows.values where w.state != .away { reclassify(w) }
            rescanAll()
        }
        refreshOverlays()
    }

    private func styleOverlays() {
        border.style(width: config.borderWidth, color: NSColor(hex: config.borderColor) ?? .controlAccentColor)
    }

    // MARK: Displays and Spaces

    private func refreshDisplays() {
        displays = NSScreen.screens.compactMap { s in
            guard let n = s.deviceDescription[NSDeviceDescriptionKey("NSScreenNumber")] as? CGDirectDisplayID,
                  let u = CGDisplayCreateUUIDFromDisplayID(n)?.takeRetainedValue() else { return nil }
            return DisplayInfo(id: CFUUIDCreateString(nil, u) as String, screen: s, full: Flip.rect(s.frame), area: Flip.rect(s.visibleFrame))
        }
        refreshSpaces()
    }

    private func refreshSpaces() {
        let spaces = SkyLight.currentSpaces()
        visible = [:]
        for d in displays {
            let s = spaces[d.id] ?? spaces["Main"]
            // Native full-screen Spaces have no strip.
            if let s, !s.isUser { continue }
            visible[d.id] = StripKey(display: d.id, space: s?.id ?? 0)
        }
    }

    private func display(for r: Rect) -> DisplayInfo? {
        func overlap(_ d: Rect) -> Double { max(0, min(r.maxX, d.maxX) - max(r.x, d.x)) * max(0, min(r.maxY, d.maxY) - max(r.y, d.y)) }
        let best = displays.max { overlap($0.full) < overlap($1.full) }
        if let best, overlap(best.full) > 0 { return best }
        return displays.min { hypot($0.full.midX - r.midX, $0.full.midY - r.midY) < hypot($1.full.midX - r.midX, $1.full.midY - r.midY) }
    }

    private func display(_ id: String) -> DisplayInfo? { displays.first { $0.id == id } }

    private func displayUnderMouse() -> DisplayInfo? {
        let p = pointerAt()
        return displays.first { $0.full.contains(p.x, Flip.height - p.y) } ?? displays.first
    }

    private func state(_ key: StripKey) -> StripState? {
        if let s = strips[key] { return s }
        guard let d = display(key.display) else { return nil }
        let s = StripState(Strip(area: d.area, options: config.layout))
        strips[key] = s
        return s
    }

    /// The strip that shortcuts act on.
    private var activeKey: StripKey? {
        if let k = lastKey, visible[k.display] == k { return k }
        return displayUnderMouse().flatMap { visible[$0.id] } ?? visible.values.first
    }

    @objc private func spaceChanged() {
        guard !frozen else { return }
        refreshSpaces()
        focusTarget = nil
        for k in visible.values { if let s = strips[k] { s.settled = false } }
        rescanAll()
        syncFocus(after: 0.05)
        startTicking(); refreshOverlays()
    }

    /// While the screen is locked or asleep macOS stops listing windows, which would look like every app closing at once.
    /// Hold the strips exactly as they are until it comes back.
    private var frozen = false
    #if DEBUG
    static var pretendLocked = false
    #endif
    private static var screenIsUnavailable: Bool {
        #if DEBUG
        if pretendLocked { return true }
        #endif
        let s = CGSessionCopyCurrentDictionary() as? [String: Any]
        return s?["CGSSessionScreenIsLocked"] as? Bool == true || s?[kCGSessionOnConsoleKey] as? Bool == false || CGDisplayIsAsleep(CGMainDisplayID()) != 0
    }

    @objc func lockChanged() {
        let locked = Self.screenIsUnavailable
        if locked {
            frozen = true
            ticker?.isPaused = true
            // Not every unlock is announced, so look again now and then.
            NSObject.cancelPreviousPerformRequests(withTarget: self, selector: #selector(lockChanged), object: nil)
            perform(#selector(lockChanged), with: nil, afterDelay: 10)
        } else if frozen {
            frozen = false
            if boot != nil { boot = []; bootWaiting = Set(apps.keys); apps.values.forEach(scan); DispatchQueue.main.asyncAfter(deadline: .now() + 1.2) { [weak self] in self?.finishBoot() } }
            screensChanged()
        }
    }

    /// Displays flicker for a moment on wake and when cables move, so wait for them to calm down.
    @objc private func screensChanged() {
        NSObject.cancelPreviousPerformRequests(withTarget: self, selector: #selector(rebuildDisplays), object: nil)
        perform(#selector(rebuildDisplays), with: nil, afterDelay: 0.6)
    }

    @objc private func rebuildDisplays() {
        guard running, !frozen, !NSScreen.screens.isEmpty else { return }
        ticker?.invalidate(); ticker = nil
        refreshDisplays()
        for (k, s) in strips {
            if let d = display(k.display) {
                s.strip.area = d.area
                for w in s.strip.windows { windows[w]?.written = nil }
                change(k) { $0.reveal() }
            } else if let home = displays.first.flatMap({ visible[$0.id] }), let target = state(home) {
                // The display is gone. Its columns join the end of the main row with their widths intact.
                for c in s.strip.columns {
                    for w in c.windows { windows[w]?.key = home; windows[w]?.written = nil }
                    target.strip.insertColumn(c, at: target.strip.columns.count, focusIt: false)
                }
                strips[k] = nil
                change(home) { $0.reveal() }
            }
        }
        rescanAll()
    }

    // MARK: Apps

    private func add(_ a: NSRunningApplication) {
        guard running, apps[a.processIdentifier] == nil, a.activationPolicy == .regular, !a.isTerminated,
              a.processIdentifier != ProcessInfo.processInfo.processIdentifier else { return }
        if let only, !only.contains(a.bundleIdentifier ?? "") { return }
        if config.rule(for: a.bundleIdentifier) == .ignore { return }
        let p = AppProxy(a)
        apps[p.pid] = p
        p.onEvent = { [weak self] app, name, id in self?.event(app, name, id) }
        p.observe { [weak self, weak p] in if let p { self?.scan(p) } }
    }

    private func scan(_ a: AppProxy) {
        guard running, apps[a.pid] === a else { return }
        a.scan { [weak self] app, infos, focus in
            guard let self, self.running, !self.frozen, !Self.screenIsUnavailable, self.apps[app.pid] === app else { return }
            if self.boot != nil {
                self.boot!.append((app, infos, focus))
                self.bootWaiting.remove(app.pid)
                self.finishBootSoon()
            } else {
                if self.latecomers.pids.remove(app.pid) != nil { self.adoptLate(app, infos) }
                self.reconcile(app, infos, focus)
            }
        }
    }

    /// Done when every app has answered, or when the rest have been silent for a moment.
    private func finishBootSoon() {
        if bootWaiting.isEmpty { return finishBoot() }
        let left = bootWaiting.count
        DispatchQueue.main.asyncAfter(deadline: .now() + 0.5) { [weak self] in
            if let self, self.boot != nil, self.bootWaiting.count == left { self.finishBoot() }
        }
    }

    /// Windows of an app that was busy at the start: beside the neighbours they had last time, or else by position.
    private func adoptLate(_ app: AppProxy, _ infos: [WindowInfo]) {
        for i in infos.sorted(by: { ($0.frame.x, $0.frame.y) < ($1.frame.x, $1.frame.y) }) where windows[i.id] == nil {
            adoptNew(app, i, focusIt: false, animated: false)
            guard let w = windows[i.id] else { continue }
            if let o = latecomers.session?.originals[String(i.id)], o.pid == app.pid { w.original = o.frame }
            guard w.state == .tiled, let s = strips[w.key], s.strip.columns.count > 1 else { continue }
            let saved = config.restoreSession ? latecomers.session?.strips.first { $0.display == w.key.display && $0.space == w.key.space } : nil
            let starts = windows.mapValues(\.original.x)
            change(w.key, animated: false) { $0.settleIn(i.id, saved: saved?.columns ?? [], startX: { starts[$0] ?? 0 }) }
        }
        if latecomers.pids.isEmpty { latecomers.session = nil }
    }

    private func rescanAll() {
        for a in NSWorkspace.shared.runningApplications { add(a) }
        apps.values.forEach(scan)
    }

    private func finishBoot() {
        guard running, !frozen, let found = boot else { return }
        boot = nil
        let session = Session.load()
        latecomers = (bootWaiting, bootWaiting.isEmpty ? nil : session)
        bootWaiting = []
        let all = found.flatMap { app, infos, _ in infos.map { (app, $0) } }.sorted { ($0.1.frame.x, $0.1.frame.y) < ($1.1.frame.x, $1.1.frame.y) }
        for (app, info) in all { adoptNew(app, info, focusIt: false, animated: false) }
        // After a crash the windows are where Sash left them, so take their true starting frames from the session file.
        for w in windows.values {
            if let o = session?.originals[String(w.id)], o.pid == w.app.pid { w.original = o.frame }
        }
        if config.restoreSession, let session {
            for (k, s) in strips {
                guard let saved = session.strips.first(where: { $0.display == k.display && $0.space == k.space }) else { continue }
                s.strip.restore(saved.columns, focus: saved.focus)
            }
        }
        for k in strips.keys { change(k, animated: false) { $0.reveal() } }
        syncFocus(after: 0)
        startTicking()
        publish()
    }

    @objc private func appLaunched(_ n: Notification) {
        if let a = n.userInfo?[NSWorkspace.applicationUserInfoKey] as? NSRunningApplication { add(a) }
    }

    @objc private func appQuit(_ n: Notification) {
        guard let a = n.userInfo?[NSWorkspace.applicationUserInfoKey] as? NSRunningApplication, let p = apps.removeValue(forKey: a.processIdentifier) else { return }
        for w in windows.values where w.app === p { drop(w, refocus: true) }
        p.stop()
        latecomers.pids.remove(p.pid)
        if bootWaiting.remove(p.pid) != nil, boot != nil { finishBootSoon() }
    }

    @objc private func appActivated(_ n: Notification) {
        guard let a = n.userInfo?[NSWorkspace.applicationUserInfoKey] as? NSRunningApplication else { return }
        guard let p = apps[a.processIdentifier] else { add(a); return refreshOverlays() }
        // It was not answering before. You are using it now, so it probably does.
        if p.needsAnotherLook { p.observe { [weak self, weak p] in if let p { self?.scan(p) } } }
        p.focusedWindow { [weak self] id in if let id { self?.focusReported(id, by: p) } }
    }

    @objc private func appHidden(_ n: Notification) {
        guard let a = n.userInfo?[NSWorkspace.applicationUserInfoKey] as? NSRunningApplication, let p = apps[a.processIdentifier] else { return }
        if a.isHidden { for w in windows.values where w.app === p && w.state == .tiled { sendAway(w) } } else {
            for w in windows.values where w.app === p && w.state == .away { bringBack(w) }
            scan(p)
        }
    }

    // MARK: Windows coming and going

    private func event(_ app: AppProxy, _ name: String, _ id: WindowID?) {
        guard running, !frozen else { return }
        switch name {
        case kAXWindowCreatedNotification: scan(app)
        case kAXFocusedWindowChangedNotification, kAXMainWindowChangedNotification:
            if NSWorkspace.shared.frontmostApplication?.processIdentifier == app.pid {
                app.focusedWindow { [weak self] f in
                    guard let self, let f else { return }
                    if self.windows[f] == nil { self.scan(app) }
                    self.focusReported(f, by: app)
                }
            } else { scan(app) }
        case kAXUIElementDestroyedNotification:
            guard let id else { return }
            app.forget(id)
            // A closed native tab hands its slot to the next tab, which only a scan can tell.
            if let w = windows[id], w.state == .tiled, visible[w.key.display] == w.key { scan(app) } else if let w = windows[id] { drop(w) }
        case kAXWindowMiniaturizedNotification: if let w = id.flatMap({ windows[$0] }) { sendAway(w) }
        case kAXWindowDeminiaturizedNotification: if let w = id.flatMap({ windows[$0] }) { bringBack(w) } else { scan(app) }
        case kAXWindowMovedNotification, kAXWindowResizedNotification: if let id { moved(id) }
        default: break
        }
    }

    private func shouldTile(_ i: WindowInfo, _ app: AppProxy) -> Bool {
        if forcedTile.contains(i.id) { return true }
        if forcedFloat.contains(i.id) { return false }
        switch config.rule(for: app.bundleID) {
        case .manage: return true
        case .float, .ignore: return false
        case nil: return i.standard && i.resizable && i.frame.w >= 120 && i.frame.h >= 80
        }
    }

    /// The display and Space a window is on. Nil when it is pinned to every Space.
    private func home(_ id: WindowID, _ frame: Rect) -> StripKey? {
        guard let d = display(for: frame) else { return nil }
        let spaces = SkyLight.spaces(of: id)
        if spaces.count > 1 { return nil }
        guard let s = spaces.first else { return visible[d.id] }
        if let k = visible.values.first(where: { $0.space == s }), k.display == d.id || visible[d.id]?.space != s { return k }
        return StripKey(display: d.id, space: s)
    }

    private func adoptNew(_ app: AppProxy, _ i: WindowInfo, focusIt: Bool, animated: Bool = true) {
        guard windows[i.id] == nil else { return }
        let key = home(i.id, i.frame)
        guard let k = key ?? activeKey else { return }
        let tile = key != nil && shouldTile(i, app)
        let w = ManagedWindow(i, app: app, state: i.minimized || i.fullscreen || app.running.isHidden ? .away : tile ? .tiled : .floating, key: k)
        // Found again after being dropped: where it sits now is Sash's doing, not the user's.
        if touched.contains(i.id), let o = originals[i.id], o.pid == app.pid { w.original = o.frame }
        windows[i.id] = w
        guard w.state == .tiled, let s = state(k) else { return }
        s.raw[i.id] = i.frame   // glide in from where the app opened it
        change(k, animated: animated) { $0.insert(i.id, width: i.frame.w, focusIt: focusIt || $0.isEmpty) }
        if focusIt { focused = i.id; lastKey = k }
    }

    private func reconcile(_ app: AppProxy, _ infos: [WindowInfo], _ focus: WindowID?) {
        let listed = Dictionary(infos.map { ($0.id, $0) }, uniquingKeysWith: { a, _ in a })
        let active = NSWorkspace.shared.frontmostApplication?.processIdentifier == app.pid
        var missing = windows.values.filter { $0.app === app && listed[$0.id] == nil && visible[$0.key.display] == $0.key && $0.state != .away }

        for i in infos {
            guard let w = windows[i.id] else { continue }
            w.title = i.title
            if i.minimized || i.fullscreen { if w.state != .away { sendAway(w) }; continue }
            if w.state == .away && !app.running.isHidden { bringBack(w) }
            // Moved to another Space through Mission Control, or to another display by macOS.
            if w.state == .tiled, handled != w.id, let h = home(i.id, i.frame), h.space != w.key.space, h.space != 0 { transfer(w, to: h) }
        }

        for i in infos where windows[i.id] == nil {
            // Native tabs are separate windows that take turns in one frame. Give the new one the old one's slot.
            if config.groupNativeTabs, !i.minimized, !i.fullscreen,
               let m = missing.firstIndex(where: { $0.state == .tiled && ($0.written ?? $0.original).isClose(to: i.frame, tolerance: 6) }) {
                let old = missing.remove(at: m)
                let w = ManagedWindow(i, app: app, state: .tiled, key: old.key)
                w.original = old.original; w.written = i.frame
                windows[old.id] = nil; windows[i.id] = w
                if let s = strips[old.key] { s.raw[i.id] = s.raw.removeValue(forKey: old.id) }
                change(old.key, animated: false) { $0.replace(old.id, with: i.id) }
                if focused == old.id { focused = i.id }
                continue
            }
            // A new tab can be listed a moment before the old one leaves. Look again before giving it a column.
            if config.groupNativeTabs, recentTabs.insert(i.id).inserted,
               windows.values.contains(where: { $0.app === app && $0.state == .tiled && ($0.written ?? $0.original).isClose(to: i.frame, tolerance: 2) }) {
                DispatchQueue.main.asyncAfter(deadline: .now() + 0.08) { [weak self, weak app] in if let app { self?.scan(app) } }
                continue
            }
            adoptNew(app, i, focusIt: active && (focus == i.id || focus == nil))
        }
        recentTabs = recentTabs.filter { windows[$0] == nil && listed[$0] != nil }
        for w in missing { drop(w, refocus: true) }
        if active, let focus { focusReported(focus, by: app) }
        publish()
    }
    private var recentTabs = Set<WindowID>()

    private func drop(_ w: ManagedWindow, refocus: Bool = false) {
        remember(w)
        windows[w.id] = nil
        forcedFloat.remove(w.id); forcedTile.remove(w.id)
        if handled == w.id { handled = nil }
        leave(w, refocus: refocus)
    }

    /// Takes a window out of its strip and closes the gap.
    private func leave(_ w: ManagedWindow, refocus: Bool) {
        guard let s = strips[w.key], s.strip.contains(w.id) else {
            if focused == w.id { focused = nil; refreshOverlays() }
            return
        }
        let had = focused == w.id
        change(w.key) { $0.remove(w.id) }
        guard had else { return }
        focused = nil
        // Stay beside the closed window rather than jumping to wherever macOS sends focus.
        if refocus, visible[w.key.display] == w.key, let next = s.strip.focusedWindow { focus(next) } else { refreshOverlays() }
    }

    private func sendAway(_ w: ManagedWindow) {
        guard w.state != .away else { return }
        if w.state == .tiled, let s = strips[w.key], let i = s.strip.columnIndex(of: w.id) {
            w.returnIndex = i; w.returnWidth = s.strip.columns[i].width
        }
        let refocus = w.state == .tiled
        w.state = .away; w.written = nil
        leave(w, refocus: refocus)
    }

    private func bringBack(_ w: ManagedWindow) {
        guard w.state == .away else { return }
        guard let i = w.returnIndex else { w.state = .floating; scanReclassify(w); return }
        w.state = .tiled; w.returnIndex = nil
        if let k = home(w.id, w.original), k.space != w.key.space { w.key = k }
        change(w.key) { $0.insertColumn(Column(w.id, width: w.returnWidth ?? .ratio(0.5)), at: i) }
        focused = w.id; lastKey = w.key
        refreshOverlays()
    }

    /// First sight of a window that started out minimized or full screen.
    private func scanReclassify(_ w: ManagedWindow) { remember(w); windows[w.id] = nil; scan(w.app) }

    private func remember(_ w: ManagedWindow) {
        if touched.contains(w.id) { originals[w.id] = .init(pid: w.app.pid, frame: w.original) }
    }

    private func reclassify(_ w: ManagedWindow) {
        leave(w, refocus: false)
        remember(w)
        windows[w.id] = nil
    }

    private func transfer(_ w: ManagedWindow, to key: StripKey, dropX: Double? = nil) {
        guard key != w.key, let from = strips[w.key], let i = from.strip.columnIndex(of: w.id), let to = state(key) else { return }
        // Keep the share of the screen, not the pixel count, when displays differ in size.
        let ratio = from.strip.ratio(of: from.strip.columns[i])
        let raw = from.raw[w.id]
        change(w.key) { $0.remove(w.id) }
        w.key = key; w.written = nil
        to.raw[w.id] = raw
        change(key) { s in
            s.insertColumn(Column(w.id, width: .ratio(min(max(ratio, 0.05), 1))), at: s.isEmpty ? 0 : s.focus + 1)
            if let dropX { s.drop(w.id, atScreenX: dropX) }
        }
        focused = w.id; lastKey = key
    }

    // MARK: Focus

    /// Focus moved somewhere, by a click, Command-Tab, the Dock or our own request.
    private func focusReported(_ id: WindowID, by app: AppProxy) {
        if let t = focusTarget, now < t.until {
            // Echoes of earlier requests arrive late while you hold a shortcut down. Ignore all but the newest.
            if t.id == id { focusTarget = (id, min(t.until, now + 0.12)) }
            return
        }
        guard let w = windows[id], focused != id || strips[w.key]?.strip.focusedWindow != id else { return }
        focusTicket += 1   // the user moved on, so stop confirming our own request
        focused = id
        if w.state == .tiled, visible[w.key.display] == w.key {
            lastKey = w.key
            change(w.key) { $0.setFocus(id) }
            showMiniMap()
        } else if visible[w.key.display] == w.key { lastKey = w.key }
        refreshOverlays(); publish()
    }

    private func focus(_ id: WindowID) {
        guard let w = windows[id] else { return }
        focused = id; lastKey = w.key
        focusTicket += 1
        let ticket = focusTicket
        focusTarget = (id, now + 0.45)
        // Many apps freeze for a moment while focus changes hands. Slide first, then hand it over as the row lands.
        if strips[w.key]?.settled == false, animating, w.state == .tiled { heldFocus = (id, ticket, now) } else { handOver(id, ticket) }
        refreshOverlays(); publish()
    }

    private func handOver(_ id: WindowID, _ ticket: Int) {
        heldFocus = nil
        guard focusTicket == ticket, let w = windows[id] else { return }
        focusTarget = (id, now + 0.45)
        focusedAt = now
        w.app.focus(id) { [weak self] in self?.focusTicket == ticket }
        confirmFocus(id, ticket, tries: 3)
        syncFocus(after: 0.5)
    }

    /// Quick switches between windows of one app can finish out of order, so check the last one and ask again if needed.
    private func confirmFocus(_ id: WindowID, _ ticket: Int, tries: Int) {
        DispatchQueue.main.asyncAfter(deadline: .now() + 0.1) { [weak self] in
            guard let self, self.focusTicket == ticket, let w = self.windows[id] else { return }
            w.app.focusedWindow { [weak self] real in
                guard let self, self.focusTicket == ticket, tries > 0 else { return }
                let front = NSWorkspace.shared.frontmostApplication?.processIdentifier == w.app.pid
                guard real != id || !front else { return }
                self.focusTarget = (id, self.now + 0.3)
                w.app.focus(id) { [weak self] in self?.focusTicket == ticket }
                self.confirmFocus(id, ticket, tries: tries - 1)
            }
        }
    }

    /// Asks macOS what really has focus, in case a request was refused.
    private func syncFocus(after delay: Double) {
        DispatchQueue.main.asyncAfter(deadline: .now() + delay) { [weak self] in
            guard let self, self.running, self.focusTarget.map({ self.now >= $0.until }) ?? true,
                  let pid = NSWorkspace.shared.frontmostApplication?.processIdentifier, let app = self.apps[pid] else { return }
            app.focusedWindow { [weak self] id in if let id { self?.focusReported(id, by: app) } }
        }
    }

    private func focusStrip(_ key: StripKey) {
        if let id = strips[key]?.strip.focusedWindow, id != focused { focus(id) } else { refreshOverlays() }
        showMiniMap()
    }

    func pick(_ id: WindowID) {
        guard let w = windows[id] else { return }
        if w.state == .tiled { change(w.key) { $0.setFocus(id) } }
        focus(id)
    }

    // MARK: Commands

    @discardableResult
    func run(_ c: Command) -> Bool {
        switch c {
        case .start: start(); return running
        case .stop: stop(); return true
        case .toggle: if running { stop() } else { start() }; return true
        default: break
        }
        guard running, !frozen, let key = activeKey, let s = state(key) else { return false }
        let onFloating = focused.flatMap { windows[$0] }?.state == .floating
        var ok = true
        switch c {
        case .focus(let d): change(key) { ok = $0.moveFocus(d) }; if ok || onFloating { focusStrip(key) }
        case .focusFirst: change(key) { ok = $0.focusColumn(0) }; focusStrip(key)
        case .focusLast: change(key) { ok = $0.focusColumn(($0.grid != nil ? $0.gridWindows.count : $0.columns.count) - 1) }; focusStrip(key)
        case .jump(let n): change(key) { ok = $0.focusColumn(n - 1) }; focusStrip(key)
        case .move(let d): change(key) { ok = $0.swap(d) }; showMiniMap()
        case .cycleWidth(let back): change(key) { $0.cycleWidth(backwards: back) }
        case .width(let r): change(key) { $0.setWidth(.ratio(r)) }
        case .fullWidth: change(key) { $0.toggleFullWidth() }
        case .matchWidths: change(key) { $0.matchWidths() }
        case .stack: change(key) { ok = $0.stack() }; showMiniMap()
        case .unstack: change(key) { ok = $0.unstack() }; showMiniMap()
        case .tabs: change(key) { ok = $0.toggleTabs() }; raiseFocused()
        case .equalize: change(key) { $0.equalizeStack() }
        case .center: change(key) { $0.centerFocused() }
        case .grid(let g): change(key) { $0.applyGrid(g) }; raiseGrid(s)
        case .strip: change(key) { $0.leaveGrid() }; showMiniMap()
        case .float: ok = toggleFloat(key)
        case .raiseFloating: for w in windows.values where w.state == .floating && w.key == key { w.app.raise(w.id) }
        case .nextDisplay: ok = sendToNextDisplay(key)
        case .start, .stop, .toggle: break
        }
        publish()
        return ok
    }

    private func raiseFocused() { if let f = focused, let w = windows[f] { w.app.raise(f) } }

    /// Windows left over from before Sash started may sit above the grid.
    private func raiseGrid(_ s: StripState) {
        for id in s.strip.gridWindows where id != focused { windows[id]?.app.raise(id) }
        raiseFocused()
    }

    private func toggleFloat(_ key: StripKey) -> Bool {
        if let f = focused, let w = windows[f], w.state == .floating {
            forcedFloat.remove(f); forcedTile.insert(f)
            w.app.frame(of: f) { [weak self] frame in
                guard let self, let frame, self.windows[f] === w, let k = self.home(f, frame) else { return }
                w.state = .tiled; w.key = k; w.written = nil; w.original = frame
                self.state(k)?.raw[f] = frame
                self.change(k) { $0.insert(f, width: frame.w) }
                self.focus(f)
            }
            return true
        }
        guard let id = strips[key]?.strip.focusedWindow, let w = windows[id], let d = display(key.display) else { return false }
        forcedTile.remove(id); forcedFloat.insert(id)
        w.state = .floating
        change(key) { $0.remove(id) }
        var f = onScreen(w.original)
        if f.w > d.area.w * 0.8 || f.h > d.area.h * 0.85 { f = Rect(0, 0, d.area.w * 0.6, d.area.h * 0.7) }
        f.x = d.area.midX - f.w / 2; f.y = d.area.midY - f.h / 2
        w.app.post(id, f.rounded, resize: true)
        focus(id)
        return true
    }

    private func sendToNextDisplay(_ key: StripKey) -> Bool {
        let order = displays.sorted { ($0.full.x, $0.full.y) < ($1.full.x, $1.full.y) }
        guard order.count > 1, let i = order.firstIndex(where: { $0.id == key.display }),
              let target = visible[order[(i + 1) % order.count].id],
              let id = strips[key]?.strip.focusedWindow, let w = windows[id] else { return false }
        transfer(w, to: target)
        focus(id)
        return true
    }

    // MARK: Swiping

    private var swipeKey: StripKey?

    func swipeBegan() {
        guard running, let k = displayUnderMouse().flatMap({ visible[$0.id] }), let s = strips[k], !s.strip.isEmpty else { swipeKey = nil; return }
        if s.strip.grid != nil { change(k) { $0.leaveGrid() } }
        swipeKey = k; s.swiping = true
        s.scroll.target = s.scroll.value; s.scroll.velocity = 0
    }

    func swipeMoved(by dx: Double) {
        guard let k = swipeKey, let s = strips[k] else { return }
        let b = s.strip.scrollBounds(), v = s.scroll.value
        // Past either end the strip resists, like a page at its limit.
        let over = v < b.lowerBound ? b.lowerBound - v : max(0, v - b.upperBound)
        let outward = (v <= b.lowerBound && dx < 0) || (v >= b.upperBound && dx > 0)
        let step = outward ? dx * 0.4 / (1 + over / 60) : dx
        s.scroll.jump(to: v + step)
        s.trail -= step
        s.settled = false
        startTicking()
        showMiniMap(hold: true)
    }

    func swipeEnded(velocity: Double) {
        guard let k = swipeKey, let s = strips[k] else { return }
        swipeKey = nil; s.swiping = false
        let v = min(max(velocity, -9000), 9000)
        s.strip.scroll = s.scroll.value
        s.strip.land(at: s.scroll.value + v * 0.16)
        s.scroll.fling(to: s.strip.scroll, velocity: v)
        s.settled = false
        startTicking()
        focusStrip(k); publish()
    }

    func stepColumn(_ d: Direction) {
        guard running, let k = displayUnderMouse().flatMap({ visible[$0.id] }) else { return }
        change(k) { $0.moveFocus(d) }
        focusStrip(k)
    }

    // MARK: Moving windows by hand

    private var hoverMonitor: Any?
    private var hoverAt = 0.0

    private func updateHoverMonitor() {
        if let m = hoverMonitor { NSEvent.removeMonitor(m); hoverMonitor = nil }
        guard running, config.focusFollowsMouse else { return }
        hoverMonitor = NSEvent.addGlobalMonitorForEvents(matching: .mouseMoved) { [weak self] _ in self?.hovered() }
    }

    private func hovered() {
        guard now - hoverAt > 0.06, !animating else { return }
        hoverAt = now
        guard focused.flatMap({ windows[$0] })?.state != .floating, let d = displayUnderMouse(), let k = visible[d.id], let s = strips[k] else { return }
        let p = pointerAt(), y = Flip.height - p.y
        guard let id = s.shown.first(where: { $0.value.visible && $0.value.frame.contains(p.x, y) })?.key, id != focused, let c = s.strip.columnIndex(of: id) else { return }
        // Only windows fully in view, so resting the pointer near an edge never scrolls the strip.
        let f = s.shown[id]!.frame
        guard f.x >= d.area.x, f.maxX <= d.area.maxX, !s.strip.columns[c].tabbed else { return }
        change(k) { $0.setFocus(id) }
        focus(id)
    }

    private func moved(_ id: WindowID) {
        guard let w = windows[id], w.state == .tiled, let s = strips[w.key], s.settled, visible[w.key.display] == w.key else { return }
        let held = pointerHeld()
        if held || now - mouseUpAt < 0.35 {
            guard handled != id else { return }
            w.app.frame(of: id) { [weak self] f in
                guard let self, let f, let sent = w.written, s.settled, self.windows[id] === w, !f.isClose(to: sent, tolerance: 6) else { return }
                self.handled = id
                self.refreshOverlays()
                if !self.pointerHeld() { self.releaseHandled() }
            }
        } else { verifySoon() }
    }

    func mouseUp() {
        mouseUpAt = now
        if handled != nil { DispatchQueue.main.asyncAfter(deadline: .now() + 0.04) { [weak self] in self?.releaseHandled() } }
    }

    private func releaseHandled() {
        guard let id = handled, let w = windows[id], let sent = w.written else { handled = nil; return }
        let x = pointerAt().x
        w.app.frame(of: id) { [weak self] f in
            guard let self, self.windows[id] === w else { return }
            self.handled = nil
            w.written = nil
            guard let f else { return }
            self.strips[w.key]?.raw[id] = f
            if abs(f.w - sent.w) > 6 || abs(f.h - sent.h) > 6 {
                self.change(w.key) { $0.adopt(id, width: f.w, height: f.h) }
            } else if let d = self.displayUnderMouse(), d.id != w.key.display, let k = self.visible[d.id] {
                self.transfer(w, to: k, dropX: x)
            } else {
                self.change(w.key) { s in if s.grid == nil { s.drop(id, atScreenX: x) } }
            }
            self.refreshOverlays()
        }
    }

    // MARK: Layout and animation

    /// Every edit to a strip goes through here: it re-lays the row and eases windows from where they are now.
    private func change(_ key: StripKey, animated: Bool = true, _ edit: (inout Strip) -> Void) {
        guard let s = state(key) else { return }
        edit(&s.strip)
        s.slots = s.strip.slots()
        if s.scroll.target != s.strip.scroll { s.scroll.glide(to: s.strip.scroll) }
        let quick = animated && animationMs > 10 && visible[key.display] == key
        if !quick && !s.swiping { s.scroll.jump(to: s.strip.scroll); s.drift = [:]; s.trail = 0 }
        if quick {
            for (id, slot) in s.slots where !slot.hidden {
                guard let old = s.raw[id] else { continue }
                // Out of view before and after: just go there, rather than sweeping across the screen.
                if s.shown[id]?.visible == false, let d = display(key.display),
                   !s.strip.place(slot.rect(atScroll: s.scroll.target), hidden: false, display: d.full, neighbours: []).visible {
                    s.drift[id] = nil; continue
                }
                let r = slot.rect(atScroll: s.position)
                let dx = old.x - r.x, dy = old.y - r.y
                guard abs(dx) > 1 || abs(dy) > 1 else { s.drift[id] = nil; continue }
                var x = s.drift[id]?.x ?? Spring(0), y = s.drift[id]?.y ?? Spring(0)
                // Leave a move that is already on its way alone, or it would keep starting over.
                if abs(x.value - dx) > 0.01 { x.value = dx; x.glide(to: 0) }
                if abs(y.value - dy) > 0.01 { y.value = dy; y.glide(to: 0) }
                s.drift[id] = (x, y)
            }
        }
        for id in s.raw.keys where s.slots[id] == nil { s.raw[id] = nil; s.drift[id] = nil; s.shown[id] = nil }
        s.settled = false
        startTicking(); saveSoon(); publish()
    }

    private func startTicking() {
        guard running, !frozen, !animating, boot == nil else { return }
        guard let d = activeKey.flatMap({ display($0.display) }) ?? displays.first else { return }
        lastTick = 0
        // Creating a display link is slow enough to drop a frame, so keep one per display and pause it at rest.
        if let t = ticker, tickerDisplay == d.id { t.isPaused = false; return }
        ticker?.invalidate()
        let t = d.screen.displayLink(target: self, selector: #selector(tick))
        t.add(to: .main, forMode: .common)
        ticker = t; tickerDisplay = d.id
    }

    @objc private func tick(_ link: CADisplayLink) {
        #if DEBUG
        let began = now
        var stepped = began, bordered = began, moving = false
        // Work done once everything has landed cannot make motion stutter, so it is logged but not counted as the worst.
        defer { let t = now - began; tickStats = (tickStats.count + 1, tickStats.total + t, moving ? max(tickStats.worst, t) : tickStats.worst)
            if t > 0.004 { slowTicks.append(String(format: "%.1fms: strips %.1f border %.1f finish %.1f", t * 1000, (stepped - began) * 1000, (bordered - stepped) * 1000, (now - bordered) * 1000)) } }
        #endif
        guard everyoneArrived() else { return }
        // After a stall, carry on from where things are instead of leaping ahead.
        let dt = lastTick == 0 ? link.duration : min(link.timestamp - lastTick, max(0.025, link.duration * 1.5))
        lastTick = link.timestamp
        beat = min(link.duration / 2, 0.010)
        var busy = false
        for key in visible.values {
            guard let s = strips[key], !s.settled else { continue }
            if step(s, key, dt) { busy = true }
        }
        #if DEBUG
        moving = busy
        stepped = now
        #endif
        refreshBorder()
        #if DEBUG
        bordered = now
        #endif
        // Held keys can keep the row moving, so never sit on it for long.
        if let h = heldFocus {
            focusTarget = (h.id, now + 0.45)
            if !busy || now - h.since > 0.6 { handOver(h.id, h.ticket) }
        }
        if !busy { ticker?.isPaused = true; refreshOverlays(); verifySoon() }
    }

    private func everyoneArrived() -> Bool {
        var arrived = true
        let patience = now - focusedAt < 0.5 ? Self.patienceWhileFocusing : Self.patience
        for (pid, app) in pace {
            let late = app.backlog
            if late == 0 { excused.remove(pid) } else if late > patience { excused.insert(pid) } else if !excused.contains(pid) { arrived = false }
        }
        if arrived { pace.removeAll(keepingCapacity: true) }
        return arrived
    }

    /// Advances one strip and sends out whatever moved. Returns false once everything is at rest.
    private func step(_ s: StripState, _ key: StripKey, _ dt: Double) -> Bool {
        guard let d = display(key.display) else { s.settled = true; return false }
        let duration = animationMs / 1000
        if !s.swiping { s.scroll.step(dt: dt, duration: duration) }
        s.trail = abs(s.trail) < 0.5 ? 0 : s.trail * exp(-dt / 0.022)
        let neighbours = displays.filter { $0.id != d.id }.map(\.full)
        for (id, slot) in s.slots {
            guard let w = windows[id] else { continue }
            var r = slot.rect(atScroll: s.position)
            if var drift = s.drift[id] {
                r.x += drift.x.step(dt: dt, duration: duration); r.y += drift.y.step(dt: dt, duration: duration)
                s.drift[id] = drift.x.isSettled && drift.y.isSettled ? nil : drift
            }
            let p = s.strip.place(r, hidden: slot.hidden, display: d.full, neighbours: neighbours)
            s.raw[id] = slot.hidden ? p.frame : r
            s.shown[id] = p
            let f = p.frame.rounded
            guard id != handled, f != w.written else { continue }
            touched.insert(id)
            if p.visible { pace[w.app.pid] = w.app }
            let resize = w.written.map { $0.w != f.w || $0.h != f.h } ?? true
            if resize, !p.visible, let old = w.written {
                // Off-screen windows can wait: size them when they are next in view.
                guard old.x != f.x || old.y != f.y else { continue }
                w.app.post(id, f, resize: false); w.written = Rect(f.x, f.y, old.w, old.h)
            } else {
                if resize { w.sizeRetries = 0 }
                w.app.post(id, f, resize: resize, wait: beat); w.written = f
            }
        }
        let moving = s.swiping || !s.scroll.isSettled || !s.drift.isEmpty || s.trail != 0
        s.settled = !moving
        return moving
    }

    /// Some apps refuse a size or move themselves. Look once things are still, then adapt or try again.
    private func verifySoon() {
        guard !verifyPending else { return }
        verifyPending = true
        DispatchQueue.main.asyncAfter(deadline: .now() + 0.18) { [weak self] in
            guard let self else { return }
            self.verifyPending = false
            guard self.running, !self.frozen, !self.animating, self.handled == nil, !self.pointerHeld() else { return }
            for key in self.visible.values {
                guard let s = self.strips[key] else { continue }
                for (id, p) in s.shown where p.visible { if let w = self.windows[id] { self.verify(w, key, s) } }
            }
        }
    }

    private func verify(_ w: ManagedWindow, _ key: StripKey, _ s: StripState) {
        w.app.frame(of: w.id) { [weak self] f in
            guard let self, let f, let sent = w.written, s.settled, self.windows[w.id] === w, w.state == .tiled, self.handled == nil else { return }
            if f.w > sent.w + 2, s.strip.grid == nil, s.strip.learnMinimum(w.id, width: f.w) {
                w.written = f
                self.change(key) { _ in }
            } else if (abs(f.h - sent.h) > 2 || abs(f.w - sent.w) > 2) && w.sizeRetries < 3 {
                w.sizeRetries += 1
                w.app.post(w.id, sent, resize: true); self.verifySoon()
            } else if abs(f.x - sent.x) > 3 || abs(f.y - sent.y) > 3 {
                w.retries += 1
                if w.retries <= 4 { w.app.post(w.id, sent, resize: true); self.verifySoon() } else {
                    // It will not stay put, so stop fighting it and let it float.
                    self.unmanageable.insert(w.app.name)
                    self.forcedFloat.insert(w.id); w.state = .floating
                    self.change(key) { $0.remove(w.id) }
                }
            } else {
                w.retries = 0
                // Settled for good at a size of its own, as terminals do when they round to whole rows.
                if w.sizeRetries < 3 { w.sizeRetries = 0 }
            }
        }
    }

    // MARK: Overlays

    private func refreshBorder() {
        guard config.border, let id = focused, handled != id, let w = windows[id], w.state == .tiled,
              visible[w.key.display] == w.key, let p = strips[w.key]?.shown[id], p.visible else { return border.hide() }
        // A border can never keep perfect time with another app's window, so it steps aside while things move.
        if strips[w.key]?.settled == false { border.conceal() } else { border.show(p.frame, over: id) }
        refreshTabs(moving: true)
    }

    private func refreshOverlays() {
        guard running else { return }
        refreshBorder(); border.restack()
        refreshTabs(moving: false)
        if config.dim > 0, let id = focused, let w = windows[id], visible[w.key.display] == w.key, let d = display(w.key.display) {
            shade.show(display: d.id, frame: d.full, below: id, amount: config.dim)
        } else { shade.hide() }
    }

    private func refreshTabs(moving: Bool) {
        if moving && tabBars.isEmpty { return }
        var live = Set<WindowID>()
        for key in visible.values {
            guard let s = strips[key], s.strip.grid == nil else { continue }
            for c in s.strip.columns where c.tabbed {
                guard let p = s.shown[c.activeWindow], p.visible, handled == nil else { continue }
                let owner = c.windows.min()!
                live.insert(owner)
                let bar = tabBars[owner] ?? TabBar { [weak self] in self?.pick($0) }
                tabBars[owner] = bar
                let h = s.strip.options.tabBarHeight
                bar.show(icons(c), active: c.activeWindow, frame: Rect(p.frame.x, p.frame.y - h, p.frame.w, h - 2))
            }
        }
        for (k, b) in tabBars where !live.contains(k) { b.hide(); tabBars[k] = nil }
    }

    private func icons(_ c: Column) -> [ColumnIcon] {
        c.windows.compactMap { id in windows[id].map { ColumnIcon(id: id, icon: $0.app.icon, title: $0.title.isEmpty ? $0.app.name : $0.title) } }
    }

    private func showMiniMap(hold: Bool = false) {
        guard config.miniMap, let k = swipeKey ?? activeKey, let s = strips[k], let d = display(k.display) else { return }
        miniMap.show(columns: s.strip.columns.map(icons), focused: s.strip.focusedWindow, on: d.area, hold: hold)
    }

    // MARK: Reporting

    func icon(_ pid: pid_t) -> NSImage? {
        #if DEBUG
        if pretending { return NSWorkspace.shared.urlForApplication(withBundleIdentifier: Self.sample[Int(pid)]).map { NSWorkspace.shared.icon(forFile: $0.path) } }
        #endif
        return apps[pid]?.icon
    }

    /// The windows a layout would show, in order, without applying it.
    func preview(_ g: GridShape) -> [WindowID] {
        #if DEBUG
        if pretending { return Array(snapshot.items.map(\.id).prefix(g.slots)) }
        #endif
        guard running, var s = activeKey.flatMap({ strips[$0]?.strip }) else { return [] }
        s.leaveGrid(); s.applyGrid(g)
        return s.gridWindows
    }

    private func publish() {
        guard !publishPending else { return }
        publishPending = true
        DispatchQueue.main.async { [weak self] in
            guard let self else { return }
            self.publishPending = false
            var n = Snapshot(running: self.running, focused: self.focused, unmanageable: self.unmanageable.sorted())
            if let k = self.activeKey, let s = self.strips[k]?.strip {
                n.items = s.windows.compactMap { id in self.windows[id].map { .init(id: id, pid: $0.app.pid, title: $0.title.isEmpty ? $0.app.name : $0.title) } }
                n.ratio = s.focusedColumn.map(s.ratio(of:)); n.grid = s.grid
            }
            n.floating = self.focused.flatMap { self.windows[$0] }?.state == .floating
            if n != self.snapshot { self.snapshot = n }
        }
    }

    /// Plain description of every strip, for `sashctl list`.
    func describe() -> [String: Any] {
        func box(_ r: Rect) -> [String: Any] { ["x": r.x, "y": r.y, "width": r.w, "height": r.h] }
        return [
            "running": running,
            "strips": strips.map { k, s -> [String: Any] in
                ["display": k.display, "space": k.space, "visible": visible[k.display] == k, "scroll": s.strip.scroll,
                 "layout": s.strip.grid?.rawValue ?? "strip",
                 "columns": s.strip.columns.map { c -> [String: Any] in
                     ["ratio": (s.strip.ratio(of: c) * 1000).rounded() / 1000, "tabbed": c.tabbed,
                      "windows": c.windows.map { id -> [String: Any] in
                          ["id": id, "app": windows[id]?.app.name ?? "", "title": windows[id]?.title ?? "", "focused": id == focused,
                           "visible": s.shown[id]?.visible ?? false, "frame": s.shown[id].map { box($0.frame) } ?? [:]]
                      }]
                 }]
            },
            "floating": windows.values.filter { $0.state == .floating }.map { ["id": $0.id, "app": $0.app.name, "title": $0.title] },
        ]
    }

    #if DEBUG
    private var pretending = false
    private static let sample = ["com.apple.Safari", "com.apple.TextEdit", "com.apple.Preview", "com.apple.Terminal"]
    /// Fills the board with a few Apple apps' icons, for drawing it without managing anything.
    func pretend() {
        pretending = true
        snapshot = Snapshot(running: true, items: Self.sample.indices.map { .init(id: WindowID($0 + 1), pid: pid_t($0), title: "Window \($0 + 1)") }, focused: 1, ratio: 0.5)
    }

    private(set) var timingReport = ""
    /// Collects how long each app takes to obey a move, readable on the next call.
    func collectTimings() {
        timingReport = ""
        for a in apps.values {
            a.timings { [weak self] m, s in
                func line(_ v: [Double]) -> String {
                    let o = v.sorted()
                    return o.isEmpty ? "-" : String(format: "n=%d p50=%.1f p95=%.1f max=%.1f", o.count, o[o.count / 2], o[Int(Double(o.count - 1) * 0.95)], o.last!)
                }
                self?.timingReport += "\(a.name) | move \(line(m)) | resize \(line(s))\n"
            }
        }
    }
    #endif

    // MARK: Session

    private func saveSoon() {
        guard !savePending else { return }
        savePending = true
        DispatchQueue.main.asyncAfter(deadline: .now() + 2) { [weak self] in
            self?.savePending = false
            if self?.running == true { self?.saveSession() }
        }
    }

    /// After a clean stop the windows are back in place, so only the order is worth keeping.
    private func saveSession(clean: Bool = false) {
        guard boot == nil else { return }
        let s = Session(
            originals: clean ? [:] : Dictionary(uniqueKeysWithValues: windows.values.map { (String($0.id), .init(pid: $0.app.pid, frame: $0.original)) }),
            strips: strips.filter { !$0.value.strip.isEmpty }.map {
                .init(display: $0.key.display, space: $0.key.space, columns: $0.value.strip.columns, focus: $0.value.strip.focusedWindow)
            })
        s.save()
    }
}

/// Column order and original frames, kept on disk so a crash or relaunch loses nothing.
struct Session: Codable {
    struct Original: Codable { var pid: pid_t; var frame: Rect }
    struct Saved: Codable { var display: String; var space: UInt64; var columns: [Column]; var focus: WindowID? }
    var originals: [String: Original]
    var strips: [Saved]

    static let folder: URL = {
        let base = ProcessInfo.processInfo.environment["SASH_STATE_DIR"].map { URL(fileURLWithPath: $0) }
            ?? FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0].appendingPathComponent("Sash")
        try? FileManager.default.createDirectory(at: base, withIntermediateDirectories: true, attributes: [.posixPermissions: 0o700])
        return base
    }()
    private static let file = folder.appendingPathComponent("session.json")
    private static let queue = DispatchQueue(label: "sash.session", qos: .utility)

    static func load() -> Session? { (try? Data(contentsOf: file)).flatMap { try? JSONDecoder().decode(Session.self, from: $0) } }
    func save() {
        Self.queue.async { if let d = try? JSONEncoder().encode(self) { try? d.write(to: Self.file, options: .atomic) } }
    }
}
