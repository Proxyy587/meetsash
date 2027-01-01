import AppKit
import SashCore

/// Converts between AppKit's bottom-left space and the top-left space the engine uses.
enum Flip {
    static var height: Double { Double(NSScreen.screens.first?.frame.maxY ?? 0) }
    static func rect(_ r: NSRect) -> Rect { Rect(r.minX, height - r.maxY, r.width, r.height) }
    static func ns(_ r: Rect) -> NSRect { NSRect(x: r.x, y: height - r.maxY, width: r.w, height: r.h) }
}

class OverlayPanel: NSPanel {
    init(clickable: Bool = false, level: NSWindow.Level = .normal) {
        super.init(contentRect: .zero, styleMask: [.borderless, .nonactivatingPanel], backing: .buffered, defer: true)
        isOpaque = false; backgroundColor = .clear; hasShadow = false
        ignoresMouseEvents = !clickable
        hidesOnDeactivate = false; isReleasedWhenClosed = false
        animationBehavior = .none
        self.level = level
        collectionBehavior = [.canJoinAllSpaces, .stationary, .ignoresCycle, .fullScreenNone]
        setAccessibilityElement(false)
    }
    override var canBecomeKey: Bool { false }
    override var canBecomeMain: Bool { false }
}

/// A panel that takes the keyboard without making Sash the active app, so the window you were using stays yours.
class KeyPanel: OverlayPanel {
    init() {
        super.init(clickable: true, level: .popUpMenu)
        collectionBehavior = [.canJoinAllSpaces, .fullScreenAuxiliary, .ignoresCycle]
        acceptsMouseMovedEvents = true
        setAccessibilityElement(true)
    }
    override var canBecomeKey: Bool { true }

    private var monitors: [Any] = []

    /// Takes the keyboard. `keys` returns true for key presses it used, and any click outside calls `leave`.
    func listen(keys: @escaping (NSEvent) -> Bool, leave: @escaping () -> Void) {
        #if DEBUG
        if ProcessInfo.processInfo.environment["SASH_SETTINGS_BEHIND"] != nil { orderFrontRegardless(); return }
        #endif
        makeKeyAndOrderFront(nil)
        if let m = NSEvent.addLocalMonitorForEvents(matching: .keyDown, handler: { [weak self] e in e.window === self && keys(e) ? nil : e }) { monitors.append(m) }
        if let m = NSEvent.addGlobalMonitorForEvents(matching: [.leftMouseDown, .rightMouseDown, .otherMouseDown], handler: { _ in leave() }) { monitors.append(m) }
    }
    func dismiss() { monitors.forEach(NSEvent.removeMonitor); monitors = []; orderOut(nil) }
}

/// Ring around the focused window, drawn in the gap so it never covers content.
final class FocusBorder {
    private let panel = OverlayPanel()
    private let ring = CALayer()
    private var above: WindowID?
    private var stale = false
    private let windowRadius: Double

    init() {
        if #available(macOS 26, *) { windowRadius = 16 } else { windowRadius = 10 }
        let v = NSView(); v.wantsLayer = true; v.layer = CALayer(); v.layer?.addSublayer(ring)
        ring.cornerCurve = .continuous
        ring.actions = ["opacity": NSNull(), "bounds": NSNull(), "position": NSNull(), "borderColor": NSNull(), "borderWidth": NSNull()]
        panel.contentView = v
    }

    func style(width: Double, color: NSColor) {
        ring.borderWidth = width; ring.borderColor = color.cgColor; ring.cornerRadius = windowRadius + width
    }

    func conceal() { if ring.opacity != 0 { ring.removeAllAnimations(); ring.opacity = 0 } }

    func show(_ r: Rect, over id: WindowID) {
        if ring.opacity == 0 {
            ring.opacity = 1
            let fade = CABasicAnimation(keyPath: "opacity")
            fade.fromValue = 0; fade.toValue = 1; fade.duration = 0.12
            ring.add(fade, forKey: "fade")
        }
        let w = ring.borderWidth
        let f = Flip.ns(Rect(r.x - w, r.y - w, r.w + 2 * w, r.h + 2 * w))
        if panel.frame.size != f.size {
            panel.setFrame(f, display: false); ring.frame = CGRect(origin: .zero, size: f.size)
        } else if panel.frame.origin != f.origin { panel.setFrameOrigin(f.origin) }
        if above != id || !panel.isVisible { above = id; stale = true; panel.order(.above, relativeTo: Int(id)) }
    }

    /// The window comes forward a moment after the border is placed, so settle the order once more, but only once.
    func restack() {
        guard stale, let a = above, panel.isVisible else { return }
        stale = false
        panel.order(.above, relativeTo: Int(a))
    }
    func hide() { if panel.isVisible { panel.orderOut(nil) }; above = nil }
}

/// Soft shade over everything except the focused window.
final class DimShade {
    private var panels: [String: OverlayPanel] = [:]

    func show(display: String, frame: Rect, below id: WindowID, amount: Double) {
        let p = panels[display] ?? {
            let p = OverlayPanel(); p.backgroundColor = .black; p.alphaValue = 0; panels[display] = p; return p
        }()
        let f = Flip.ns(frame)
        if p.frame != f { p.setFrame(f, display: true) }
        if abs(p.alphaValue - amount) > 0.001 { p.alphaValue = amount }
        p.order(.below, relativeTo: Int(id))
        for (k, other) in panels where k != display { other.orderOut(nil) }
    }
    func hide() { panels.values.forEach { $0.orderOut(nil) } }
}

struct ColumnIcon { var id: WindowID; var icon: NSImage; var title: String }

/// The one surface for everything that appears over your windows: frosted, quiet, and light or dark like the rest of the Mac.
final class Glass: NSVisualEffectView {
    private let edge = CALayer(), radius: Double

    init(radius r: Double) {
        radius = r
        super.init(frame: .zero)
        material = .popover; blendingMode = .behindWindow; state = .active; wantsLayer = true
        let d = 2 * r + 1, mask = NSImage(size: NSSize(width: d, height: d), flipped: false) { NSColor.black.setFill(); NSBezierPath(roundedRect: $0, xRadius: r, yRadius: r).fill(); return true }
        mask.capInsets = NSEdgeInsets(top: r, left: r, bottom: r, right: r); mask.resizingMode = .stretch
        maskImage = mask
        edge.borderWidth = 1; edge.cornerRadius = r; edge.zPosition = 1; edge.actions = ["bounds": NSNull(), "position": NSNull(), "borderColor": NSNull()]
    }
    required init?(coder: NSCoder) { nil }

    override func layout() {
        super.layout()
        if edge.superlayer == nil { layer?.addSublayer(edge) }
        edge.frame = bounds
    }
    override func updateLayer() { super.updateLayer(); effectiveAppearance.performAsCurrentDrawingAppearance { edge.borderColor = NSColor.labelColor.withAlphaComponent(0.1).cgColor } }
}

/// The plate behind what you are using, and the small mark on it. Both slide to the next one.
final class Lit: NSView {
    private let plate = CALayer(), mark = CALayer()
    override init(frame: NSRect) {
        super.init(frame: frame)
        wantsLayer = true; layer = CALayer()
        plate.cornerCurve = .continuous; mark.backgroundColor = Brand.vermilion.cgColor; mark.cornerRadius = 1.5
        layer?.addSublayer(plate); layer?.addSublayer(mark)
        plate.opacity = 0; mark.opacity = 0
    }
    required init?(coder: NSCoder) { nil }
    override func viewDidChangeEffectiveAppearance() { tint() }
    private func tint() { effectiveAppearance.performAsCurrentDrawingAppearance { plate.backgroundColor = NSColor.labelColor.withAlphaComponent(0.1).cgColor } }

    func move(plate p: CGRect?, mark m: CGRect?, radius: Double, animated: Bool) {
        tint()
        CATransaction.begin()
        CATransaction.setAnimationDuration(0.2); CATransaction.setAnimationTimingFunction(CAMediaTimingFunction(controlPoints: 0.2, 0.9, 0.3, 1))
        CATransaction.setDisableActions(!animated || plate.opacity == 0 || NSWorkspace.shared.accessibilityDisplayShouldReduceMotion)
        plate.cornerRadius = radius
        if let p { plate.frame = p }
        if let m { mark.frame = m }
        plate.opacity = p == nil ? 0 : 1; mark.opacity = m == nil ? 0 : 1
        CATransaction.commit()
    }
}

/// Little picture of the row that appears while you move along it.
final class MiniMap {
    private let panel = OverlayPanel(level: .statusBar)
    private let view = MiniMapView()
    private var hideTimer: Timer?

    init() { panel.contentView = view; panel.hasShadow = true }

    func show(columns: [[ColumnIcon]], focused: WindowID?, on display: Rect, hold: Bool) {
        guard columns.count > 1 else { return hideNow() }
        // A swipe asks many times a second, and drawing takes time away from moving windows.
        view.show(columns, focused, animated: panel.isVisible)
        let s = view.fittingSize
        let f = Flip.ns(Rect((display.midX - s.width / 2).rounded(), display.maxY - s.height - 14, s.width, s.height))
        if panel.frame != f { panel.setFrame(f, display: false) }
        if panel.alphaValue != 1 { panel.animator().alphaValue = 1; panel.alphaValue = 1 }
        if !panel.isVisible { panel.orderFrontRegardless() }
        hideTimer?.invalidate()
        guard !hold else { return }
        hideTimer = Timer.scheduledTimer(withTimeInterval: 1.1, repeats: false) { [weak self] _ in self?.fade() }
    }

    private func fade() {
        if NSWorkspace.shared.accessibilityDisplayShouldReduceMotion { return hideNow() }
        NSAnimationContext.runAnimationGroup({ $0.duration = 0.22; panel.animator().alphaValue = 0 }) { [weak self] in
            if let p = self?.panel, p.alphaValue < 0.01 { p.orderOut(nil) }
        }
    }
    func hideNow() { hideTimer?.invalidate(); panel.orderOut(nil) }
}

/// The apps in the row, in order. Windows that share a place sit close together.
final class MiniMapView: NSView {
    private let glass = Glass(radius: 15), lit = Lit(), icons = Icons()
    private var columns: [[ColumnIcon]] = [], focused: WindowID?
    private static let icon = 22.0, near = 4.0, pad = 7.0, side = 6.0, height = 48.0, most = 4

    override init(frame: NSRect) {
        super.init(frame: frame)
        for v in [glass, lit, icons] { v.frame = bounds; v.autoresizingMask = [.width, .height]; addSubview(v) }
    }
    required init?(coder: NSCoder) { nil }

    private static func width(_ c: [ColumnIcon]) -> Double { Double(min(c.count, most)) * (icon + near) - near + 2 * pad }
    override var fittingSize: NSSize { NSSize(width: columns.reduce(2 * Self.side) { $0 + Self.width($1) }, height: Self.height) }

    func show(_ c: [[ColumnIcon]], _ f: WindowID?, animated: Bool) {
        let same = columns.map { $0.map(\.id) } == c.map { $0.map(\.id) }
        guard !same || focused != f else { return }
        columns = c; focused = f
        var x = Self.side, places: [(NSImage, NSRect)] = [], plate: CGRect?, mark: CGRect?
        for col in c {
            for (i, a) in col.prefix(Self.most).enumerated() {
                let r = NSRect(x: x + Self.pad + Double(i) * (Self.icon + Self.near), y: 14.5, width: Self.icon, height: Self.icon)
                places.append((a.icon, r))
                if a.id == f { mark = CGRect(x: r.midX - 5, y: 9, width: 10, height: 3) }
            }
            if col.contains(where: { $0.id == f }) { plate = CGRect(x: x, y: 5, width: Self.width(col), height: Self.height - 10) }
            x += Self.width(col)
        }
        if !same { icons.places = places; icons.needsDisplay = true }
        lit.move(plate: plate, mark: mark, radius: 10, animated: animated && same)
    }

    private final class Icons: NSView {
        var places: [(NSImage, NSRect)] = []
        override func draw(_ dirty: NSRect) { for (i, r) in places { i.draw(in: r) } }
    }

    #if DEBUG
    func within() { glass.blendingMode = .withinWindow }
    #endif
}

/// Clickable tabs above a tabbed column.
final class TabBar {
    private let panel = OverlayPanel(clickable: true)
    private let view = TabBarView()
    init(_ pick: @escaping (WindowID) -> Void) { panel.contentView = view; view.pick = pick }

    func show(_ tabs: [ColumnIcon], active: WindowID, frame: Rect) {
        let f = Flip.ns(frame)
        if panel.frame.size != f.size { panel.setFrame(f, display: false) } else if panel.frame.origin != f.origin { panel.setFrameOrigin(f.origin) }
        view.show(tabs, active)
        if !panel.isVisible { panel.order(.above, relativeTo: Int(active)) }
    }
    func hide() { panel.orderOut(nil) }
}

final class TabBarView: NSView {
    private let glass = Glass(radius: 9), lit = Lit(), titles = Titles()
    private var active: WindowID = 0
    var pick: ((WindowID) -> Void)?

    override init(frame: NSRect) {
        super.init(frame: frame)
        for v in [glass, lit, titles] { v.frame = bounds; v.autoresizingMask = [.width, .height]; addSubview(v) }
        titles.pick = { [weak self] in self?.pick?($0) }
    }
    required init?(coder: NSCoder) { nil }

    func show(_ tabs: [ColumnIcon], _ a: WindowID) {
        guard active != a || titles.tabs.map(\.id) != tabs.map(\.id) || titles.tabs.map(\.title) != tabs.map(\.title) else { return }
        let slide = titles.tabs.map(\.id) == tabs.map(\.id)
        titles.tabs = tabs; titles.active = a; active = a; titles.needsDisplay = true
        place(animated: slide)
    }
    private func place(animated: Bool) { lit.move(plate: titles.tabs.firstIndex { $0.id == active }.map { titles.frame($0).insetBy(dx: 2, dy: 2) }, mark: nil, radius: 7, animated: animated) }
    override func setFrameSize(_ s: NSSize) { super.setFrameSize(s); place(animated: false) }

    private final class Titles: NSView {
        var tabs: [ColumnIcon] = [], active: WindowID = 0, pick: ((WindowID) -> Void)?
        override func acceptsFirstMouse(for event: NSEvent?) -> Bool { true }
        override func setFrameSize(_ s: NSSize) { super.setFrameSize(s); needsDisplay = true }

        func frame(_ i: Int) -> NSRect {
            let w = bounds.width / Double(max(tabs.count, 1))
            return NSRect(x: Double(i) * w, y: 0, width: w, height: bounds.height)
        }
        override func draw(_ dirty: NSRect) {
            let p = NSMutableParagraphStyle(); p.lineBreakMode = .byTruncatingTail
            for (i, t) in tabs.enumerated() {
                let r = frame(i), on = t.id == active, title = NSAttributedString(string: t.title, attributes: [
                    .font: NSFont.systemFont(ofSize: 12, weight: on ? .medium : .regular), .foregroundColor: on ? NSColor.labelColor : .secondaryLabelColor, .paragraphStyle: p])
                // Icon and title sit together in the middle, as tabs in Safari do.
                let room = max(0, r.width - 42), w = min(ceil(title.size().width) + 1, room), x = r.midX - (w + 21) / 2
                t.icon.draw(in: NSRect(x: x, y: r.midY - 7.5, width: 15, height: 15), from: .zero, operation: .sourceOver, fraction: on ? 1 : 0.75)
                title.draw(in: NSRect(x: x + 21, y: r.midY - 7.5, width: w, height: 15))
            }
        }
        override func mouseDown(with e: NSEvent) {
            let p = convert(e.locationInWindow, from: nil)
            if let i = tabs.indices.first(where: { frame($0).contains(p) }) { pick?(tabs[i].id) }
        }
    }

    #if DEBUG
    func within() { glass.blendingMode = .withinWindow }
    #endif
}

extension NSColor {
    convenience init?(hex: String) {
        let s = hex.trimmingCharacters(in: CharacterSet(charactersIn: "# "))
        guard s.count == 6, let v = Int(s, radix: 16) else { return nil }
        self.init(srgbRed: Double(v >> 16) / 255, green: Double(v >> 8 & 255) / 255, blue: Double(v & 255) / 255, alpha: 1)
    }
}
