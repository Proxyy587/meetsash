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

/// Little picture of the row that appears while you move along it.
final class MiniMap {
    private let panel = OverlayPanel(level: .statusBar)
    private let view = MiniMapView()
    private var hideTimer: Timer?

    init() { panel.contentView = view }

    func show(columns: [[ColumnIcon]], focused: WindowID?, on display: Rect, hold: Bool) {
        guard columns.count > 1 else { return hideNow() }
        view.columns = columns; view.focused = focused
        let s = view.fittingSize
        let f = Flip.ns(Rect((display.midX - s.width / 2).rounded(), display.maxY - s.height - 14, s.width, s.height))
        if panel.frame != f { panel.setFrame(f, display: false) }
        view.needsDisplay = true
        panel.animator().alphaValue = 1
        panel.alphaValue = 1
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

private final class MiniMapView: NSView {
    var columns: [[ColumnIcon]] = []
    var focused: WindowID?
    private let icon = 20.0, pad = 7.0

    private func width(_ c: [ColumnIcon]) -> Double { Double(min(c.count, 4)) * (icon + 2) - 2 + 10 }
    override var fittingSize: NSSize {
        NSSize(width: columns.reduce(pad * 2 - 3) { $0 + width($1) + 3 }, height: icon + 10 + pad * 2)
    }

    override func draw(_ dirty: NSRect) {
        let shape = NSBezierPath(roundedRect: bounds.insetBy(dx: 0.5, dy: 0.5), xRadius: 14, yRadius: 14)
        Brand.surface.withAlphaComponent(0.92).setFill(); shape.fill()
        NSColor(white: 1, alpha: 0.14).setStroke(); shape.stroke()
        var x = pad
        for c in columns {
            let w = width(c), r = NSRect(x: x, y: pad, width: w, height: icon + 10)
            let on = c.contains { $0.id == focused }
            (on ? Brand.vermilion : NSColor(white: 1, alpha: 0.1)).setFill()
            NSBezierPath(roundedRect: r, xRadius: 8, yRadius: 8).fill()
            for (i, a) in c.prefix(4).enumerated() {
                let faded = on && c.count > 1 && a.id != focused
                a.icon.draw(in: NSRect(x: x + 5 + Double(i) * (icon + 2), y: pad + 5, width: icon, height: icon),
                            from: .zero, operation: .sourceOver, fraction: faded ? 0.55 : 1)
            }
            x += w + 3
        }
    }
}

/// Clickable tabs above a tabbed column.
final class TabBar {
    private let panel = OverlayPanel(clickable: true)
    private let view = TabBarView()
    init(_ pick: @escaping (WindowID) -> Void) { panel.contentView = view; view.pick = pick }

    func show(_ tabs: [ColumnIcon], active: WindowID, frame: Rect) {
        let f = Flip.ns(frame)
        if panel.frame.size != f.size { panel.setFrame(f, display: false) } else if panel.frame.origin != f.origin { panel.setFrameOrigin(f.origin) }
        if view.active != active || view.tabs.map(\.id) != tabs.map(\.id) || view.tabs.map(\.title) != tabs.map(\.title) {
            view.tabs = tabs; view.active = active; view.needsDisplay = true
        }
        if !panel.isVisible { panel.order(.above, relativeTo: Int(active)) }
    }
    func hide() { panel.orderOut(nil) }
}

private final class TabBarView: NSView {
    var tabs: [ColumnIcon] = []
    var active: WindowID = 0
    var pick: ((WindowID) -> Void)?
    override func acceptsFirstMouse(for event: NSEvent?) -> Bool { true }

    private func frame(_ i: Int) -> NSRect {
        let w = (bounds.width - 4 * Double(tabs.count - 1)) / Double(max(tabs.count, 1))
        return NSRect(x: Double(i) * (w + 4), y: 4, width: w, height: bounds.height - 4)
    }
    override func setFrameSize(_ s: NSSize) { super.setFrameSize(s); needsDisplay = true }

    override func draw(_ dirty: NSRect) {
        let p = NSMutableParagraphStyle(); p.lineBreakMode = .byTruncatingTail
        for (i, t) in tabs.enumerated() {
            let r = frame(i), on = t.id == active
            (on ? Brand.vermilionDeep : Brand.surface).setFill()
            NSBezierPath(roundedRect: r, xRadius: 8, yRadius: 8).fill()
            t.icon.draw(in: NSRect(x: r.minX + 7, y: r.midY - 8, width: 16, height: 16))
            (t.title as NSString).draw(in: NSRect(x: r.minX + 28, y: r.midY - 8, width: max(0, r.width - 36), height: 16), withAttributes: [
                .font: NSFont.systemFont(ofSize: 11.5, weight: on ? .semibold : .regular),
                .foregroundColor: NSColor(white: 1, alpha: on ? 1 : 0.75), .paragraphStyle: p,
            ])
        }
    }
    override func mouseDown(with e: NSEvent) {
        let p = convert(e.locationInWindow, from: nil)
        if let i = tabs.indices.first(where: { frame($0).contains(p) }) { pick?(tabs[i].id) }
    }
}

extension NSColor {
    convenience init?(hex: String) {
        let s = hex.trimmingCharacters(in: CharacterSet(charactersIn: "# "))
        guard s.count == 6, let v = Int(s, radix: 16) else { return nil }
        self.init(srgbRed: Double(v >> 16) / 255, green: Double(v >> 8 & 255) / 255, blue: Double(v & 255) / 255, alpha: 1)
    }
}
