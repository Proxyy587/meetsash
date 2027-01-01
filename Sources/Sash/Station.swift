import AppKit
import Carbon.HIToolbox
import QuartzCore
import SashCore

/// Lights up where a window will land. One panel covers the display and only the light inside it moves.
final class DropMarker {
    private let panel = OverlayPanel()
    private let light = CALayer(), label = CATextLayer(), chip = CALayer()
    private var shown = false

    init() {
        let v = NSView(); v.wantsLayer = true; v.layer = CALayer()
        light.cornerCurve = .continuous; light.opacity = 0
        light.borderColor = Brand.vermilion.cgColor
        chip.backgroundColor = NSColor(white: 0.08, alpha: 0.78).cgColor; chip.cornerRadius = 13; chip.opacity = 0
        label.fontSize = 12.5; label.font = NSFont.systemFont(ofSize: 12.5, weight: .medium); label.alignmentMode = .center; label.foregroundColor = .white
        chip.addSublayer(label); v.layer?.addSublayer(light); v.layer?.addSublayer(chip)
        panel.contentView = v
    }

    /// `below` keeps the window you are holding in front.
    func show(_ r: Rect, says: String?, on display: Rect, below id: WindowID?) {
        let f = Flip.ns(display), moved = panel.frame != f, fresh = !shown || moved
        if moved { panel.setFrame(f, display: false) }
        let bar = r.w < 12, still = NSWorkspace.shared.accessibilityDisplayShouldReduceMotion
        let box = CGRect(x: r.x - display.x, y: display.maxY - r.maxY, width: r.w, height: r.h)
        CATransaction.begin()
        CATransaction.setAnimationDuration(0.16); CATransaction.setAnimationTimingFunction(CAMediaTimingFunction(controlPoints: 0.2, 0.9, 0.3, 1))
        // The first time it fades in at its place, rather than flying in from the last one.
        CATransaction.setDisableActions(fresh || still)
        light.frame = box; light.cornerRadius = bar ? 3 : 12; light.borderWidth = bar ? 0 : 2
        light.backgroundColor = (bar ? Brand.vermilion : Brand.vermilion.withAlphaComponent(0.12)).cgColor
        if let says {
            let scale = panel.backingScaleFactor
            label.contentsScale = scale; label.string = says
            let w = ceil((says as NSString).size(withAttributes: [.font: NSFont.systemFont(ofSize: 12.5, weight: .medium)]).width) + 26
            chip.frame = CGRect(x: box.midX - w / 2, y: box.midY - 13, width: w, height: 26); label.frame = CGRect(x: 0, y: 5, width: w, height: 16)
        }
        CATransaction.commit()
        CATransaction.begin(); CATransaction.setAnimationDuration(0.12); CATransaction.setDisableActions(still)
        light.opacity = 1; chip.opacity = says == nil ? 0 : 1
        CATransaction.commit()
        if !shown || moved || !panel.isVisible { shown = true; if let id { panel.order(.below, relativeTo: Int(id)) } else { panel.orderFrontRegardless() } }
    }

    func hide() {
        guard shown else { return }
        shown = false
        CATransaction.begin(); CATransaction.setAnimationDuration(0.12)
        CATransaction.setCompletionBlock { [weak self] in if let self, !self.shown { self.panel.orderOut(nil) } }
        light.opacity = 0; chip.opacity = 0
        CATransaction.commit()
    }
}

/// The layouts, at the top of the display. While you hold a window, a small tab shows that
/// it is there, and it opens when you bring the window to it. A shortcut calls it too, and then the keyboard works it.
final class Station {
    private let panel = KeyPanel()
    private let view = StationView()
    private var called: (change: (Choice?) -> Void, pick: (Choice?) -> Void)?
    typealias Choice = (shape: GridShape, cell: Int)
    private(set) var isOpen = false
    private(set) var choice: Choice?
    private var display: Rect?
    private var waiting: DispatchWorkItem?

    init() {
        view.wantsLayer = true; glass.addSubview(view); panel.contentView = glass; panel.hasShadow = true
        view.autoresizingMask = [.minXMargin, .maxXMargin, .minYMargin]
    }

    private let glass = Glass(radius: 14)
    private static let tab = NSSize(width: 104, height: 28)
    private static let down: Double = 6

    /// Opens it for the keyboard and the pointer. `change` hears every step, and `pick` the choice, or nil when you leave.
    func call(on d: Rect, windows: Int, icon: NSImage, at now: Choice?, change: @escaping (Choice?) -> Void, pick: @escaping (Choice?) -> Void) {
        hide()
        view.windows = windows
        guard !view.shapes.isEmpty else { return }
        display = d; view.windows = windows; view.icon = icon; view.called = true; called = (change, pick)
        isOpen = true; panel.ignoresMouseEvents = false
        place(open: true, animated: true)
        view.point = { [weak self] in if let c = $0 { self?.choose(c) } }
        view.press = { [weak self] in if $0 != nil { self?.finish(self?.choice) } }
        panel.listen(keys: { [weak self] in self?.key($0) ?? false }, leave: { [weak self] in self?.finish(nil) })
        choose(now ?? view.shapes.first.map { ($0, 0) })
    }

    private func choose(_ c: Choice?) {
        guard c?.shape != choice?.shape || c?.cell != choice?.cell else { return }
        choice = c; view.choice = c; called?.change(c)
    }

    private func finish(_ c: Choice?) { let done = called?.pick; hide(); done?(c) }

    /// Left and right go from layout to layout, up and down through the places in one, and a number goes straight to it.
    private func key(_ e: NSEvent) -> Bool {
        let all = view.shapes
        switch Int(e.keyCode) {
        case kVK_Escape: finish(nil)
        case kVK_Return, kVK_ANSI_KeypadEnter, kVK_Space: finish(choice)
        case kVK_LeftArrow, kVK_RightArrow:
            guard let c = choice, let i = all.firstIndex(of: c.shape) else { break }
            let next = all[(i + (Int(e.keyCode) == kVK_RightArrow ? 1 : all.count - 1)) % all.count]
            choose((next, min(c.cell, next.slots - 1)))
        case kVK_UpArrow, kVK_DownArrow:
            guard let c = choice else { break }
            choose((c.shape, (c.cell + (Int(e.keyCode) == kVK_DownArrow ? 1 : c.shape.slots - 1)) % c.shape.slots))
        default:
            guard let n = e.charactersIgnoringModifiers.flatMap({ Int($0) }), all.indices.contains(n - 1) else { return false }
            choose((all[n - 1], min(choice?.cell ?? 0, all[n - 1].slots - 1)))
        }
        return true
    }

    func track(x: Double, y: Double, on d: Rect, windows: Int, icon: NSImage?, changed: @escaping () -> Void) {
        if display != d { hide(); display = d }
        view.windows = windows; view.icon = icon; view.called = false; panel.ignoresMouseEvents = true
        guard !view.shapes.isEmpty else { return }
        if !panel.isVisible { place(open: false, animated: true) }
        let mid = d.midX, size = view.boardSize, bottom: Double = d.y + Self.down + Double(size.height)
        // Easy to hit even when there are only one or two layouts to show.
        let reach = max(Double(size.width) / 2, 260)
        if isOpen {
            // Generous edges, so a small slip does not close it.
            if abs(x - mid) > reach + 40 || y > bottom + 32 { close(); return changed() }
            // The view is drawn from its bottom left corner.
            let spot = view.cell(at: NSPoint(x: x - (mid - size.width / 2), y: bottom - y))
            if spot?.0 != choice?.shape || spot?.1 != choice?.cell { choice = spot.map { ($0.0, $0.1) }; view.choice = choice }
            return
        }
        // Up into the gap above the windows opens it at once. Passing by along the title bars does not, resting there does.
        let near = abs(x - mid) < reach, under: Double = d.y + Self.down + Double(Self.tab.height) + 4
        let onTab = abs(x - mid) < Self.tab.width / 2 && y < under
        if near && y < d.y + 6 { open(); changed() } else if onTab {
            guard waiting == nil else { return }
            let w = DispatchWorkItem { [weak self] in self?.waiting = nil; self?.open(); changed() }
            waiting = w; DispatchQueue.main.asyncAfter(deadline: .now() + 0.22, execute: w)
        } else { waiting?.cancel(); waiting = nil }
    }

    private func open() { guard !isOpen, panel.isVisible else { return }; waiting?.cancel(); waiting = nil; isOpen = true; place(open: true, animated: true) }
    private func close() { isOpen = false; choice = nil; view.choice = nil; place(open: false, animated: true) }

    private func place(open: Bool, animated: Bool) {
        guard let d = display else { return }
        let s = open ? view.boardSize : Self.tab, to = Flip.ns(Rect((d.midX - s.width / 2).rounded(), d.y + Self.down, s.width, s.height)), fresh = !panel.isVisible
        let still = !animated || NSWorkspace.shared.accessibilityDisplayShouldReduceMotion
        view.open = open
        if fresh { panel.setFrame(still ? to : to.offsetBy(dx: 0, dy: 8), display: false); panel.alphaValue = still ? 1 : 0 }
        // Always whole, in the middle and against the top. The glass opens around it.
        view.frame = NSRect(x: (glass.bounds.width - s.width) / 2, y: glass.bounds.height - s.height, width: s.width, height: s.height)
        view.needsDisplay = true
        panel.orderFrontRegardless()
        guard !still else { return panel.setFrame(to, display: true) }
        view.alphaValue = fresh ? 1 : 0
        NSAnimationContext.runAnimationGroup {
            $0.duration = 0.2; $0.timingFunction = CAMediaTimingFunction(controlPoints: 0.2, 0.9, 0.3, 1)
            panel.animator().setFrame(to, display: true); panel.animator().alphaValue = 1; view.animator().alphaValue = 1
        }
    }

    func hide() {
        waiting?.cancel(); waiting = nil
        isOpen = false; choice = nil; view.choice = nil; display = nil; called = nil; view.point = nil; view.press = nil
        if panel.isVisible { panel.dismiss() }
    }

    #if DEBUG
    /// Where the middle of a cell is on screen, so tests can carry a window there.
    func spot(_ g: GridShape, _ cell: Int) -> (Double, Double)? {
        guard isOpen, let d = display, let r = view.cells(g)?[cell] else { return nil }
        return (d.midX - view.boardSize.width / 2 + r.midX, d.y + Self.down + view.boardSize.height - r.midY)
    }
    static func picture(windows: Int, icon: NSImage?, called: Bool, choice: Choice?) -> NSView {
        let v = StationView(), g = Glass(radius: 14); v.wantsLayer = true; v.windows = windows; v.icon = icon; v.called = called; v.open = true; g.blendingMode = .withinWindow
        g.frame = NSRect(origin: .zero, size: v.boardSize); v.frame = g.bounds; g.addSubview(v); v.choice = choice; return g
    }
    #endif
}

private final class StationView: NSView {
    var open = false
    var windows = 0 { didSet { if windows != oldValue { needsDisplay = true } } }
    var choice: Station.Choice? { didSet { needsDisplay = true; ride(from: oldValue) } }
    /// Opened with the shortcut, so the pointer and the keyboard work in it.
    var called = false
    var icon: NSImage? { didSet { if icon !== oldValue { rider.contents = icon?.layerContents(forContentsScale: 2) } } }
    var point: ((Station.Choice?) -> Void)?, press: ((Station.Choice?) -> Void)?
    private let rider = CALayer()

    /// The window's icon travels along to the place you choose.
    private func ride(from old: Station.Choice?) {
        if rider.superlayer == nil { rider.opacity = 0; rider.contentsGravity = .resizeAspect; layer?.addSublayer(rider) }
        CATransaction.begin(); CATransaction.setDisableActions(true)
        defer { CATransaction.commit() }
        guard let c = choice, let r = cells(c.shape)?[c.cell] else { rider.opacity = 0; return }
        let was = rider.presentation()?.position ?? rider.position, size = min(24, min(r.width, r.height) - 3)
        rider.bounds = CGRect(x: 0, y: 0, width: size, height: size); rider.position = CGPoint(x: r.midX, y: r.midY); rider.opacity = 1
        guard old != nil, !NSWorkspace.shared.accessibilityDisplayShouldReduceMotion else { return }
        let go = CASpringAnimation(keyPath: "position")
        go.fromValue = was; go.toValue = rider.position; go.stiffness = 420; go.damping = 30; go.duration = go.settlingDuration
        rider.add(go, forKey: "ride")
    }

    override func updateTrackingAreas() {
        trackingAreas.forEach(removeTrackingArea)
        addTrackingArea(NSTrackingArea(rect: .zero, options: [.mouseMoved, .activeAlways, .inVisibleRect], owner: self))
        super.updateTrackingAreas()
    }
    override func acceptsFirstMouse(for event: NSEvent?) -> Bool { true }
    override func mouseMoved(with e: NSEvent) { point?(cell(at: convert(e.locationInWindow, from: nil))) }
    override func mouseDown(with e: NSEvent) { let c = cell(at: convert(e.locationInWindow, from: nil)); point?(c); press?(c) }

    private let tile = NSSize(width: 76, height: 50), gap = 16.0, side = 18.0, top = 16.0
    private var foot: Double { called ? 36 : 16 }
    /// The layouts there are enough windows for.
    var shapes: [GridShape] { GridShape.allCases.filter { $0.slots <= windows } }
    var boardSize: NSSize { NSSize(width: max(side * 2 + Double(shapes.count) * (tile.width + gap) - gap, called ? 250 : 0), height: foot + tile.height + top) }

    private func box(_ i: Int) -> NSRect {
        let all = Double(shapes.count) * (tile.width + gap) - gap
        return NSRect(x: (boardSize.width - all) / 2 + Double(i) * (tile.width + gap), y: foot, width: tile.width, height: tile.height)
    }
    func cells(_ g: GridShape) -> [NSRect]? {
        shapes.firstIndex(of: g).map { i in
            let b = box(i), s = 3.0
            return g.cells.map { c in NSRect(x: b.minX + c.x * (b.width + s), y: b.maxY + s - c.maxY * (b.height + s), width: c.w * (b.width + s) - s, height: c.h * (b.height + s) - s) }
        }
    }

    func cell(at p: NSPoint) -> (GridShape, Int)? {
        for g in shapes {
            // The cells touch for the pointer, though they are drawn apart.
            if let c = cells(g)?.firstIndex(where: { $0.insetBy(dx: -3, dy: -3).contains(p) }) { return (g, c) }
        }
        return nil
    }

    override func draw(_ dirty: NSRect) {
        let quiet = NSColor.labelColor
        guard open else {
            for (i, c) in GridShape.leftStack.cells.enumerated() {
                let b = NSRect(x: 14, y: 8.5, width: 14, height: 11), s = 1.6
                (i == 2 ? Brand.vermilion : quiet.withAlphaComponent(0.45)).setFill()
                NSBezierPath(roundedRect: NSRect(x: b.minX + c.x * (b.width + s), y: b.maxY + s - c.maxY * (b.height + s), width: c.w * (b.width + s) - s, height: c.h * (b.height + s) - s), xRadius: 1.5, yRadius: 1.5).fill()
            }
            ("Layouts" as NSString).draw(at: NSPoint(x: 37, y: 6.5), withAttributes: [.font: NSFont.systemFont(ofSize: 12.5, weight: .medium), .foregroundColor: quiet])
            return
        }
        for g in shapes {
            let here = choice?.shape == g
            for (n, c) in cells(g)!.enumerated() {
                (here && choice?.cell == n ? Brand.vermilion : quiet.withAlphaComponent(here ? 0.28 : 0.16)).setFill()
                NSBezierPath(roundedRect: c, xRadius: 5, yRadius: 5).fill()
            }
        }
        guard called else { return }
        let p = NSMutableParagraphStyle(); p.alignment = .center
        ("Arrows to choose, Return to place" as NSString).draw(in: NSRect(x: 0, y: 11, width: bounds.width, height: 16), withAttributes: [.font: NSFont.systemFont(ofSize: 11.5), .foregroundColor: quiet.withAlphaComponent(0.7), .paragraphStyle: p])
    }
}
