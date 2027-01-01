import AppKit
import ApplicationServices
import SashCore

struct WindowInfo {
    var id: WindowID
    var frame: Rect
    var title: String
    var standard: Bool
    var resizable: Bool
    var minimized: Bool
    var fullscreen: Bool
}

/// Everything Sash asks of one app. Accessibility calls block until the app answers, so each app has its own
/// queue: a slow app delays only itself. Frame changes are kept in a mailbox where the newest one wins, so a
/// busy app skips animation steps instead of falling behind.
final class AppProxy {
    let pid: pid_t
    let running: NSRunningApplication
    let bundleID: String?
    let name: String
    lazy var icon: NSImage = running.icon ?? NSWorkspace.shared.icon(for: .applicationBundle)

    /// Called on the main thread with the raw notification name and the window it concerns, when known.
    var onEvent: ((AppProxy, String, WindowID?) -> Void)?

    private let ax: AXUIElement
    private let queue: DispatchQueue
    private var observer: AXObserver?
    private var elements: [WindowID: AXUIElement] = [:]      // queue only
    private var idByElement: [AXUIElement: WindowID] = [:]   // main only

    private struct Write { var frame: Rect; var resize: Bool }
    private var lock = os_unfair_lock_s()
    private var mailbox: [WindowID: Write] = [:]
    private var mailedAt = 0.0
    private var lastResize = 1.0
    private var focusStall = 0.02                            // seconds, unknown counts as slow
    private var stallNow = 0.0, stallUntil = 0.0             // queue only
    private var draining = false
    private var drainBegan = 0.0
    private var headStart = 0.0
    #if DEBUG
    var moves: [Double] = [], sizes: [Double] = []           // queue only, milliseconds per write
    func timings(_ done: @escaping ([Double], [Double]) -> Void) { queue.async { [self] in let r = (moves, sizes); DispatchQueue.main.async { done(r.0, r.1) } } }
    #endif
    private var enhancedUI = false                           // queue only
    private var enhancedCheck = 0.0                          // queue only
    private(set) var scanning = false                        // main only
    private var scanAgain = false                            // main only
    private var misses = 0                                   // main only
    private var observed = false, observing = false          // main only
    private var stopped = false                              // queue only
    /// The app has not answered lately, so what Sash knows about it may be out of date.
    var needsAnotherLook: Bool { !observed || misses > 0 }

    private static let watched = [
        kAXWindowCreatedNotification, kAXFocusedWindowChangedNotification, kAXMainWindowChangedNotification,
    ]
    /// Asked of the app as a whole, and good to have. Sash works without them.
    private static let welcome = [kAXUIElementDestroyedNotification]
    private static let watchedPerWindow = [
        kAXUIElementDestroyedNotification, kAXWindowMovedNotification, kAXWindowResizedNotification,
        kAXWindowMiniaturizedNotification, kAXWindowDeminiaturizedNotification,
    ]

    init(_ app: NSRunningApplication) {
        running = app
        pid = app.processIdentifier
        bundleID = app.bundleIdentifier
        name = app.localizedName ?? app.bundleIdentifier ?? "App"
        ax = AXUIElementCreateApplication(pid)
        queue = DispatchQueue(label: "sash.app.\(pid)", qos: .userInteractive)
    }

    // MARK: Watching

    /// Starts listening. Apps that are still launching refuse at first, so this retries for a few seconds.
    func observe(ready: @escaping () -> Void) {
        guard !observing else { return }
        observing = true
        observe(attempt: 0) { [weak self] ok in
            DispatchQueue.main.async { self?.observing = false; self?.observed = ok; ready() }
        }
    }

    private func observe(attempt: Int, _ done: @escaping (Bool) -> Void) {
        queue.async { [weak self] in
            guard let self, !self.stopped else { return }
            if self.observer == nil {
                var o: AXObserver?
                let callback: AXObserverCallback = { _, element, name, ref in
                    guard let ref else { return }
                    let me = Unmanaged<AppProxy>.fromOpaque(ref).takeUnretainedValue()
                    me.received(name as String, element)
                }
                guard AXObserverCreate(self.pid, callback, &o) == .success, let o else { return done(false) }
                self.observer = o
                CFRunLoopAddSource(CFRunLoopGetMain(), AXObserverGetRunLoopSource(o), .commonModes)
            }
            let me = Unmanaged.passUnretained(self).toOpaque()
            var ok = true
            for n in Self.watched {
                let e = AXObserverAddNotification(self.observer!, self.ax, n as CFString, me)
                if e != .success && e != .notificationAlreadyRegistered { ok = false }
                if e == .cannotComplete { break }   // no answer: asking for the rest would only wait again
            }
            // A window that its app only hides says nothing itself, but the app does. Not every app can, so a refusal here is fine.
            let last = ok || attempt >= 12
            if last { for n in Self.welcome { _ = AXObserverAddNotification(self.observer!, self.ax, n as CFString, me) } }
            if last { done(ok) } else {
                self.queue.asyncAfter(deadline: .now() + 0.1 * Double(attempt + 1)) { self.observe(attempt: attempt + 1, done) }
            }
        }
    }

    /// Must be called before the last reference goes away: the observer holds an unretained pointer to this object.
    func stop() {
        onEvent = nil
        // Never wait for the app here: it may be the reason things are slow. The closures keep self alive until the last callback.
        queue.async { [self] in
            let o = observer
            observer = nil; stopped = true   // a late retry must not start listening again
            DispatchQueue.main.async { [self] in
                if let o { CFRunLoopRemoveSource(CFRunLoopGetMain(), AXObserverGetRunLoopSource(o), .commonModes) }
                withExtendedLifetime(self) {}
            }
        }
    }

    private func received(_ name: String, _ element: AXUIElement) {
        let id = idByElement[element]
        if name == kAXUIElementDestroyedNotification { idByElement[element] = nil }
        onEvent?(self, name, id)
    }

    // MARK: Reading

    /// Lists the app's windows on the current Spaces and the one with keyboard focus. An app that does not answer is
    /// asked again a few times with longer gaps, then left alone until something happens in it.
    func scan(_ done: @escaping (AppProxy, [WindowInfo], WindowID?) -> Void) {
        if scanning { scanAgain = true; return }
        scanning = true
        queue.async { [weak self] in
            guard let self else { return }
            var infos: [WindowInfo] = [], fresh: [(AXUIElement, WindowID)] = []
            let (list, listError) = self.ax.fetch(kAXWindowsAttribute, [AXUIElement].self)
            var hung = listError == .cannotComplete
            for e in list ?? [] {
                guard let id = e.windowID else { continue }
                let asked = CACurrentMediaTime()
                let (found, error) = Self.read(e, id)
                // Stopping matters twice over: each further window would wait as long, and the ones left out would
                // look closed. A quick refusal is just an odd window, so only a real wait counts.
                if error == .cannotComplete, CACurrentMediaTime() - asked > 0.5 { hung = true; break }
                guard let info = found else { continue }
                infos.append(info)
                if self.elements[id] != e {
                    self.elements[id] = e; fresh.append((e, id))
                    if let o = self.observer {
                        let me = Unmanaged.passUnretained(self).toOpaque()
                        for n in Self.watchedPerWindow { AXObserverAddNotification(o, e, n as CFString, me) }
                    }
                }
            }
            let focused = hung ? nil : self.ax.element(kAXFocusedWindowAttribute)?.windowID
            DispatchQueue.main.async {
                for (e, id) in fresh { self.idByElement[e] = id }
                self.scanning = false
                // A nil list means the app did not answer. Reporting "no windows" would tear its columns down.
                if list != nil && !hung { self.misses = 0; done(self, infos, focused) }
                if self.scanAgain { self.scanAgain = false; self.scan(done) } else if hung {
                    self.misses = min(self.misses + 1, 6)
                    guard self.misses < 6, self.onEvent != nil else { return }
                    DispatchQueue.main.asyncAfter(deadline: .now() + 0.25 * pow(2, Double(self.misses))) { [weak self] in
                        if let self, self.misses > 0, self.onEvent != nil { self.scan(done) }
                    }
                }
            }
        }
    }

    private static func read(_ e: AXUIElement, _ id: WindowID) -> (WindowInfo?, AXError) {
        let names = [kAXRoleAttribute, kAXSubroleAttribute, kAXPositionAttribute, kAXSizeAttribute,
                     kAXMinimizedAttribute, "AXFullScreen", kAXModalAttribute, kAXTitleAttribute]
        let (values, error) = e.fetch(names)
        guard let v = values, v.count == names.count, v[0] as? String == kAXWindowRole,
              let frame = AXUIElement.rect(v[2], v[3]) else { return (nil, error) }
        var resizable = DarwinBoolean(false)
        AXUIElementIsAttributeSettable(e, kAXSizeAttribute as CFString, &resizable)
        return (WindowInfo(
            id: id, frame: frame, title: v[7] as? String ?? "",
            standard: v[1] as? String == kAXStandardWindowSubrole && v[6] as? Bool != true,
            resizable: resizable.boolValue, minimized: v[4] as? Bool ?? false, fullscreen: v[5] as? Bool ?? false), .success)
    }

    func focusedWindow(_ done: @escaping (WindowID?) -> Void) {
        queue.async { [ax] in
            let id = ax.element(kAXFocusedWindowAttribute)?.windowID
            DispatchQueue.main.async { done(id) }
        }
    }

    func frame(of id: WindowID, _ done: @escaping (Rect?) -> Void) {
        queue.async { [weak self] in
            let f = self?.elements[id]?.frame
            DispatchQueue.main.async { done(f) }
        }
    }

    // MARK: Writing

    /// Queues a frame. Only the latest frame per window is ever sent.
    /// `wait` delays the write by a few milliseconds, to pick its moment between two screen refreshes.
    func post(_ id: WindowID, _ frame: Rect, resize: Bool, wait: Double = 0) {
        os_unfair_lock_lock(&lock)
        if mailbox.isEmpty { mailedAt = CACurrentMediaTime() }
        mailbox[id] = Write(frame: frame, resize: resize || mailbox[id]?.resize == true)
        let start = !draining
        if start { draining = true; drainBegan = CACurrentMediaTime(); headStart = wait }
        os_unfair_lock_unlock(&lock)
        if start { queue.async { [weak self] in self?.drain() } }
    }

    /// How long the newest frames have been waiting for the app to finish the ones before, or 0 once it has started on them.
    var waiting: Double {
        os_unfair_lock_lock(&lock); defer { os_unfair_lock_unlock(&lock) }
        return mailbox.isEmpty ? 0 : CACurrentMediaTime() - mailedAt
    }

    /// Every frame sent so far has been applied.
    var caughtUp: Bool {
        os_unfair_lock_lock(&lock); defer { os_unfair_lock_unlock(&lock) }
        return !draining
    }

    /// The last resize fitted between two screen refreshes, so the app can keep up with one on every step.
    var resizesQuickly: Bool {
        os_unfair_lock_lock(&lock); defer { os_unfair_lock_unlock(&lock) }
        return lastResize < 0.012
    }

    /// The last times this app got the keyboard it kept answering, so its windows can go on moving meanwhile.
    var takesFocusQuickly: Bool {
        os_unfair_lock_lock(&lock); defer { os_unfair_lock_unlock(&lock) }
        return focusStall < 0.016
    }

    /// Watches how long the app keeps Sash waiting around a change of focus. One bad time is forgotten only after several good ones.
    private func watchFocus() {
        stallNow = 0; stallUntil = CACurrentMediaTime() + 0.3
        for wait in [0.015, 0.06] {
            queue.asyncAfter(deadline: .now() + wait) { [weak self] in self?.timed { _ = self?.ax.get(kAXFrontmostAttribute, Bool.self) } }
        }
        queue.asyncAfter(deadline: .now() + 0.32) { [weak self] in
            guard let self, CACurrentMediaTime() > self.stallUntil else { return }
            os_unfair_lock_lock(&self.lock); self.focusStall = max(self.stallNow, self.focusStall / 2); os_unfair_lock_unlock(&self.lock)
        }
    }

    private func timed(_ work: () -> Void) {
        let t = CACurrentMediaTime()
        work()
        if t < stallUntil { stallNow = max(stallNow, CACurrentMediaTime() - t) }
    }

    private func hasNewer(_ id: WindowID) -> Bool {
        os_unfair_lock_lock(&lock); defer { os_unfair_lock_unlock(&lock) }
        return mailbox[id] != nil
    }

    private func drain() {
        os_unfair_lock_lock(&lock)
        let rest = drainBegan + headStart - CACurrentMediaTime()
        os_unfair_lock_unlock(&lock)
        if rest > 0.0005 { usleep(UInt32(rest * 1_000_000)) }
        pauseEnhancedUI()
        while true {
            os_unfair_lock_lock(&lock)
            let batch = mailbox
            mailbox.removeAll(keepingCapacity: true)
            if batch.isEmpty { draining = false }
            os_unfair_lock_unlock(&lock)
            if batch.isEmpty { return }
            for (id, w) in batch {
                guard let e = elements[id] else { continue }
                #if DEBUG
                let t = CACurrentMediaTime()
                defer { let ms = (CACurrentMediaTime() - t) * 1000; if w.resize { sizes.append(ms) } else { moves.append(ms) } }
                #endif
                if w.resize {
                    // macOS trims a size that would not fit where the window currently is, so move it first.
                    let asked = CACurrentMediaTime()
                    e.setOrigin(w.frame); e.setSize(w.frame)
                    os_unfair_lock_lock(&lock); lastResize = CACurrentMediaTime() - asked; os_unfair_lock_unlock(&lock)
                    // A slow resize leaves this place out of date. Going back to it would look like a stumble.
                    if !hasNewer(id) { e.setOrigin(w.frame) }
                } else { timed { e.setOrigin(w.frame) } }
            }
        }
    }

    /// Chromium and Electron animate every move while this flag is on, which looks like lag. Pause it while moving windows.
    private func pauseEnhancedUI() {
        let now = CACurrentMediaTime()
        guard now - enhancedCheck > 1 else { return }
        enhancedCheck = now
        guard ax.get("AXEnhancedUserInterface", Bool.self) == true else { return }
        ax.set("AXEnhancedUserInterface", kCFBooleanFalse)
        enhancedUI = true
        resumeEnhancedUI()
    }

    private func resumeEnhancedUI() {
        queue.asyncAfter(deadline: .now() + 1.2) { [weak self] in
            guard let self, self.enhancedUI else { return }
            if CACurrentMediaTime() - self.enhancedCheck < 1.1 { return self.resumeEnhancedUI() }
            self.enhancedUI = false
            self.ax.set("AXEnhancedUserInterface", kCFBooleanTrue)
        }
    }

    /// Focuses a window unless `stillWanted` says a newer request has replaced this one.
    func focus(_ id: WindowID, stillWanted: @escaping () -> Bool, done: @escaping () -> Void = {}) {
        queue.async { [weak self] in
            defer { DispatchQueue.main.async(execute: done) }
            guard let self, stillWanted() else { return }
            let e = self.elements[id]
            self.watchFocus()
            if !SkyLight.focus(pid: self.pid, window: id) {
                e?.set(kAXMainAttribute, kCFBooleanTrue)
                self.ax.set(kAXFrontmostAttribute, kCFBooleanTrue)
            }
            if let e { self.timed { AXUIElementPerformAction(e, kAXRaiseAction as CFString) } }
        }
    }

    func raise(_ id: WindowID) {
        queue.async { [weak self] in
            if let e = self?.elements[id] { AXUIElementPerformAction(e, kAXRaiseAction as CFString) }
        }
    }

    /// Out of the Dock, or out of hiding. macOS then reports it like any other change.
    func bringBack(_ id: WindowID) {
        if running.isHidden { running.unhide() }
        queue.async { [weak self] in
            guard let self, let e = self.elements[id] else { return }
            e.set(kAXMinimizedAttribute, kCFBooleanFalse)
            if !SkyLight.focus(pid: self.pid, window: id) { self.ax.set(kAXFrontmostAttribute, kCFBooleanTrue) }
            AXUIElementPerformAction(e, kAXRaiseAction as CFString)
        }
    }

    /// Puts windows back when Sash stops. Runs through the queue so it lands after any pending move.
    func restore(_ frames: [WindowID: Rect], group: DispatchGroup) {
        os_unfair_lock_lock(&lock); mailbox.removeAll(); os_unfair_lock_unlock(&lock)
        queue.async(group: group) { [self] in
            var left = frames.filter { elements[$0.key] != nil }
            let deadline = CACurrentMediaTime() + 1.2
            // Browsers apply a move a moment after accepting it, and a size sent meanwhile can undo it. So look, and try again.
            for _ in 0..<8 where !left.isEmpty {
                for (id, f) in left { if let e = elements[id] { e.setOrigin(f); e.setSize(f); e.setOrigin(f) } }
                guard CACurrentMediaTime() < deadline else { break }
                usleep(50_000)
                left = left.filter { id, f in
                    guard let e = elements[id] else { return false }
                    guard let real = e.frame else { return true }
                    // Compare against the frame asked for; a window that rounds its own size is close enough.
                    return !real.isClose(to: f, tolerance: 3)
                }
            }
        }
    }

    func forget(_ id: WindowID) { queue.async { [weak self] in self?.elements[id] = nil } }
}
