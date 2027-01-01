import AppKit
import SashCore

/// Turns trackpad movement into strip movement.
///
/// Two sources feed it: Option plus a two-finger scroll, and an opt-in three- or four-finger swipe. The scroll tap
/// runs on its own thread and only ever sees scroll events, so it adds no delay to anything else.
final class Gestures {
    var onBegan: (() -> Void)?
    var onMoved: ((Double) -> Void)?
    var onEnded: ((Double) -> Void)?
    var onStep: ((Direction) -> Void)?

    private var scrollTap: CFMachPort?
    private var scrollLoop: CFRunLoop?
    private var touchTap: CFMachPort?
    private var touchSource: CFRunLoopSource?

    // Written on main, read on the tap thread. Plain word-sized values, and a stale read is harmless.
    private var natural = true
    private var speed = 1.0
    private var fingers = 0

    private var claimed = false        // tap thread: this scroll gesture is ours until it ends
    private var wheelAt = 0.0          // tap thread

    private var active = false         // main
    private var samples: [(t: Double, dx: Double)] = []

    func configure(_ c: Config, on: Bool) {
        natural = c.naturalSwipe; speed = c.scrollSpeed; fingers = c.swipeFingers
        if on && c.optionScroll { startScroll() } else { stopScroll() }
        if on && c.swipeFingers > 0 { startTouch() } else { stopTouch() }
    }

    // MARK: Option + scroll

    private func startScroll() {
        guard scrollTap == nil else { return }
        let callback: CGEventTapCallBack = { _, type, event, ref in
            let me = Unmanaged<Gestures>.fromOpaque(ref!).takeUnretainedValue()
            if type == .tapDisabledByTimeout || type == .tapDisabledByUserInput {
                if let t = me.scrollTap { CGEvent.tapEnable(tap: t, enable: true) }
                return Unmanaged.passUnretained(event)
            }
            return me.scrolled(event) ? nil : Unmanaged.passUnretained(event)
        }
        guard let tap = CGEvent.tapCreate(tap: .cgSessionEventTap, place: .headInsertEventTap, options: .defaultTap,
                                          eventsOfInterest: 1 << CGEventType.scrollWheel.rawValue, callback: callback,
                                          userInfo: Unmanaged.passUnretained(self).toOpaque()) else { return }
        scrollTap = tap
        let source = CFMachPortCreateRunLoopSource(nil, tap, 0)
        let thread = Thread { [weak self] in
            self?.scrollLoop = CFRunLoopGetCurrent()
            CFRunLoopAddSource(CFRunLoopGetCurrent(), source, .commonModes)
            CFRunLoopRun()
        }
        thread.name = "sash.scroll"; thread.qualityOfService = .userInteractive; thread.stackSize = 256 << 10
        thread.start()
    }

    private func stopScroll() {
        guard let t = scrollTap else { return }
        CGEvent.tapEnable(tap: t, enable: false)
        CFMachPortInvalidate(t)
        if let l = scrollLoop { CFRunLoopStop(l) }
        scrollTap = nil; scrollLoop = nil; claimed = false
    }

    /// Tap thread. Returns true when the event belongs to the strip and the app under the pointer must not see it.
    private func scrolled(_ e: CGEvent) -> Bool {
        let phase = e.getIntegerValueField(.scrollWheelEventScrollPhase), momentum = e.getIntegerValueField(.scrollWheelEventMomentumPhase)
        let held = e.flags.intersection([.maskAlternate, .maskCommand, .maskControl, .maskShift]) == .maskAlternate
        let precise = e.getIntegerValueField(.scrollWheelEventIsContinuous) != 0

        if !precise {
            guard held else { return false }
            let t = CACurrentMediaTime()
            let x = e.getIntegerValueField(.scrollWheelEventDeltaAxis2), y = e.getIntegerValueField(.scrollWheelEventDeltaAxis1)
            let d = x != 0 ? x : y
            if d != 0, t - wheelAt > 0.14 {
                wheelAt = t
                DispatchQueue.main.async { [weak self] in self?.onStep?(d < 0 ? .east : .west) }
            }
            return true
        }

        // The strip does its own gliding, so momentum from a claimed gesture is dropped even after Option is released.
        if momentum != 0 { return claimed }
        if phase == 1 { claimed = held }
        guard claimed else { return false }
        if phase == 4 || phase == 8 {
            DispatchQueue.main.async { [weak self] in self?.end() }
            return true
        }
        let dx = e.getDoubleValueField(.scrollWheelEventPointDeltaAxis2), dy = e.getDoubleValueField(.scrollWheelEventPointDeltaAxis1)
        // Follow whichever way the fingers mostly move.
        let d = -(abs(dx) >= abs(dy) ? dx : dy) * speed * 1.4 * (natural ? 1 : -1)
        DispatchQueue.main.async { [weak self] in self?.move(d) }
        return true
    }

    #if DEBUG
    /// Feeds synthetic trackpad events through the same code the tap uses. Returns whether the tap is live.
    func simulateScroll(steps: Int, dx: Double, option: Bool) -> String {
        func event(_ phase: Int64, _ d: Double) -> Bool {
            let e = CGEvent(scrollWheelEvent2Source: nil, units: .pixel, wheelCount: 2, wheel1: 0, wheel2: 0, wheel3: 0)!
            e.setIntegerValueField(.scrollWheelEventIsContinuous, value: 1)
            e.setIntegerValueField(.scrollWheelEventScrollPhase, value: phase)
            e.setDoubleValueField(.scrollWheelEventPointDeltaAxis2, value: d)
            e.flags = option ? .maskAlternate : []
            return scrolled(e)
        }
        DispatchQueue.global().async {
            _ = event(1, 0)
            for _ in 0..<steps { _ = event(2, dx); usleep(8000) }
            _ = event(4, 0)
        }
        return scrollTap.map { CGEvent.tapIsEnabled(tap: $0) } == true ? "tap on\n" : "tap off\n"
    }
    #endif

    // MARK: Three and four fingers

    private func startTouch() {
        guard touchTap == nil else { return }
        let callback: CGEventTapCallBack = { _, type, event, ref in
            let me = Unmanaged<Gestures>.fromOpaque(ref!).takeUnretainedValue()
            if type == .tapDisabledByTimeout || type == .tapDisabledByUserInput {
                if let t = me.touchTap { CGEvent.tapEnable(tap: t, enable: true) }
            } else { me.touched(event) }
            return Unmanaged.passUnretained(event)
        }
        // Listening only cannot hold events up. Some systems want Input Monitoring for that, and then an active tap still works.
        func make(_ o: CGEventTapOptions) -> CFMachPort? {
            CGEvent.tapCreate(tap: .cgSessionEventTap, place: .headInsertEventTap, options: o,
                              eventsOfInterest: CGEventMask(NSEvent.EventTypeMask.gesture.rawValue), callback: callback,
                              userInfo: Unmanaged.passUnretained(self).toOpaque())
        }
        guard let tap = make(.listenOnly) ?? make(.defaultTap) else { return }
        touchTap = tap
        touchSource = CFMachPortCreateRunLoopSource(nil, tap, 0)
        CFRunLoopAddSource(CFRunLoopGetMain(), touchSource, .commonModes)
    }

    private func stopTouch() {
        guard let t = touchTap else { return }
        CFMachPortInvalidate(t)
        if let s = touchSource { CFRunLoopRemoveSource(CFRunLoopGetMain(), s, .commonModes) }
        touchTap = nil; touchSource = nil; touch = nil
    }

    private struct Touch { var last: Double; var start: NSPoint; var recognised = false; var lifting = 0 }
    private var touch: Touch?

    private func touched(_ event: CGEvent) {
        guard let e = NSEvent(cgEvent: event), e.type == .gesture else { return }
        let down = e.allTouches().filter { !$0.phase.isDisjoint(with: [.began, .moved, .stationary]) }
        if down.isEmpty && e.allTouches().isEmpty { return }   // other gesture traffic, not a finger report
        guard down.count == fingers else {
            if let t = touch {
                if t.recognised { end() }
                touch = nil
            }
            return
        }
        let x = down.reduce(0) { $0 + $1.normalizedPosition.x } / Double(down.count)
        let y = down.reduce(0) { $0 + $1.normalizedPosition.y } / Double(down.count)
        guard var t = touch else { touch = Touch(last: x, start: NSPoint(x: x, y: y)); return }
        if !t.recognised {
            // Resting fingers and vertical swipes (Mission Control) must not nudge the strip.
            let dx = abs(x - t.start.x), dy = abs(y - t.start.y)
            guard dx > 0.025, dx > dy * 1.4 else { return }
            t.recognised = true; t.last = x
        }
        let width = (NSScreen.main?.frame.width ?? 1500)
        let d = -(x - t.last) * width * 1.5 * speed * (natural ? 1 : -1)
        t.last = x; touch = t
        if abs(d) > 0.3 { move(d) }
    }

    // MARK: Shared

    private func move(_ dx: Double) {
        if !active { active = true; samples = []; onBegan?() }
        let t = CACurrentMediaTime()
        samples.append((t, dx))
        if samples.count > 24 { samples.removeFirst(8) }
        onMoved?(dx)
    }

    /// Speed comes from the last few samples, so one odd frame cannot launch the strip and a pause before lifting means no fling.
    private func end() {
        guard active else { return }
        active = false
        let t = CACurrentMediaTime()
        let recent = samples.filter { t - $0.t < 0.09 }
        let span = max(t - (recent.first?.t ?? t), 0.016)
        onEnded?(recent.count < 2 ? 0 : recent.dropFirst().reduce(0) { $0 + $1.dx } / span)
    }

    // MARK: Conflicts

    /// Name of the macOS setting using the same fingers, if any.
    static func conflict(fingers: Int) -> String? {
        guard fingers > 0 else { return nil }
        for domain in ["com.apple.AppleMultitouchTrackpad", "com.apple.driver.AppleBluetoothMultitouch.trackpad"] {
            guard let d = UserDefaults(suiteName: domain) else { continue }
            if fingers == 3 && d.bool(forKey: "TrackpadThreeFingerDrag") { return "Three-finger drag" }
            let key = fingers == 3 ? "TrackpadThreeFingerHorizSwipeGesture" : "TrackpadFourFingerHorizSwipeGesture"
            if d.integer(forKey: key) == 2 { return "Swipe between full-screen applications" }
        }
        return nil
    }
}
