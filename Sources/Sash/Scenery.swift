import AppKit
import QuartzCore
import SashCore
import SwiftUI

/// The painted sky from the website, with cabins riding a cable. Light mode is day and dark mode is dusk.
/// Core Animation moves everything, so Sash itself does no work for each frame.
struct Scenery: NSViewRepresentable {
    /// Height of the cable, from the top (0) to the bottom (1). Nil leaves it out.
    var cable: Double?
    /// Which cabins ride, by the letters of their pictures.
    var cabins = ""
    var scale = 0.6
    /// Points a second.
    var speed = 15.0
    /// The two tall clouds at the back.
    var towers = false
    /// How much of the height the cloud banks fill.
    var mid = 0.4, front = 0.2
    /// Stretches the dark part of the sky down, where text needs it.
    var deep = 1.0

    func makeNSView(context: Context) -> SceneryView { SceneryView(self) }
    func updateNSView(_ v: SceneryView, context: Context) { if v.scene != self { v.scene = self; v.build() } }
}
extension Scenery: Equatable {}

final class SceneryView: NSView {
    var scene: Scenery
    private var built = NSSize.zero

    init(_ s: Scenery) {
        scene = s
        super.init(frame: .zero)
        wantsLayer = true; layer?.masksToBounds = true
        setAccessibilityElement(false)
        NSWorkspace.shared.notificationCenter.addObserver(self, selector: #selector(build), name: NSWorkspace.accessibilityDisplayOptionsDidChangeNotification, object: nil)
    }
    required init?(coder: NSCoder) { nil }

    override var isFlipped: Bool { true }
    override func hitTest(_: NSPoint) -> NSView? { nil }
    override func viewDidChangeEffectiveAppearance() { build() }
    override func viewDidChangeBackingProperties() { build() }
    override func layout() { super.layout(); if built != bounds.size { build() } }

    @objc func build() {
        guard let root = layer, bounds.width > 1, bounds.height > 1 else { return }
        built = bounds.size
        let W = bounds.width, H = bounds.height, night = effectiveAppearance.isDark, tone = night ? "dusk" : "day"
        let still = NSWorkspace.shared.accessibilityDisplayShouldReduceMotion
        CATransaction.begin(); CATransaction.setDisableActions(true)
        defer { CATransaction.commit() }
        root.sublayers?.forEach { $0.removeFromSuperlayer() }

        let sky = CAGradientLayer(), stops = Brand.sky(night: night)
        sky.frame = bounds; sky.colors = stops.map(\.0.cgColor); sky.locations = stops.map { NSNumber(value: min(1, $0.1 * scene.deep)) }
        root.addSublayer(sky)

        /// A strip of cloud across the bottom that slowly wanders.
        func bank(_ name: String, height: Double, drift: Double, shift: Double) {
            guard height > 0, let i = Art.picture("\(tone)-\(name)") else { return }
            let l = CALayer(), ratio = Double(i.width) / Double(i.height), h = max(H * height, (W + drift) / ratio), w = h * ratio
            // Wide windows need a taller picture. Its lower part hangs below the edge.
            l.contents = i; l.frame = CGRect(x: -(w - W - drift) * shift - drift, y: H - H * height, width: w, height: h)
            root.addSublayer(l)
            guard !still else { return }
            let a = CABasicAnimation(keyPath: "transform.translation.x")
            a.fromValue = 0; a.toValue = drift; a.duration = drift * 1.2; a.autoreverses = true; a.repeatCount = .infinity
            a.timingFunction = CAMediaTimingFunction(name: .easeInEaseOut)
            l.add(a, forKey: "drift")
        }

        if scene.towers, let i = Art.picture("\(tone)-back") {
            let l = CALayer(), ratio = Double(i.width) / Double(i.height), w = max(W, H * ratio), h = w / ratio
            l.contents = i; l.frame = CGRect(x: (W - w) / 2, y: H * 1.15 - h, width: w, height: h)
            root.addSublayer(l)
        }
        bank("mid", height: scene.mid, drift: 18, shift: 0.7)

        if let c = scene.cable {
            let y = H * c, sag = min(18, W * 0.022), path = CGMutablePath(), reach = 260 * scene.scale
            path.move(to: CGPoint(x: -reach, y: y)); path.addQuadCurve(to: CGPoint(x: W + reach, y: y), control: CGPoint(x: W / 2, y: y + sag * 2))
            for (color, width, up) in [(Brand.line, 4.4, 0.0), (NSColor(hex: night ? "#8A92C0" : "#8390B8")!, 1.3, -0.6)] {
                let s = CAShapeLayer()
                s.path = path; s.fillColor = nil; s.strokeColor = color.cgColor; s.lineWidth = width * (0.5 + scene.scale / 2); s.position.y = up
                root.addSublayer(s)
            }
            let art = scene.cabins.compactMap { Art.picture("\(tone)-\($0)") }
            // Each picture is 270 points tall with 24 of air on both sides, and its wheels sit 25 from the top.
            let k = scene.scale, widths = art.map { Double($0.width) / Double($0.height) * 270 * k }
            let length = W + 2 * reach, used = widths.reduce(0, +), gap = max(0, (length - used) / Double(max(art.count, 1)))
            var x = 0.0
            for (n, i) in art.enumerated() {
                let l = CALayer(), at = x + widths[n] / 2
                x += widths[n] + gap
                l.contents = i; l.bounds = CGRect(x: 0, y: 0, width: widths[n], height: 270 * k)
                l.anchorPoint = CGPoint(x: 0.5, y: 25.0 / 270)
                let t = at / length
                l.position = CGPoint(x: -reach + at, y: y + sag * 4 * t * (1 - t))
                root.addSublayer(l)
                guard !still else { continue }
                let ride = CAKeyframeAnimation(keyPath: "position"), took = length / scene.speed
                ride.path = path; ride.calculationMode = .paced; ride.duration = took; ride.repeatCount = .infinity; ride.timeOffset = took * t
                l.add(ride, forKey: "ride")
                let sway = CABasicAnimation(keyPath: "transform.rotation.z")
                sway.fromValue = -0.012; sway.toValue = 0.012; sway.duration = 2.4 + Double(n) * 0.3; sway.autoreverses = true; sway.repeatCount = .infinity
                sway.timingFunction = CAMediaTimingFunction(name: .easeInEaseOut); sway.timeOffset = Double(n) * 0.9
                l.add(sway, forKey: "sway")
            }
        }
        bank("front", height: scene.front, drift: 34, shift: 0.35)
    }
}

// MARK: Cabins

/// A window drawn as a cabin. It takes the size it is given.
struct Cabin<Inside: View>: View {
    var paint: Int
    var bar = 13.0, base = 7.0, corner = 9.0, line = 2.0
    @ViewBuilder var inside: () -> Inside
    @Environment(\.colorScheme) private var scheme

    var body: some View {
        let night = scheme == .dark, (top, low) = Brand.paint(paint, night: night)
        let shape = UnevenRoundedRectangle(topLeadingRadius: corner, bottomLeadingRadius: corner * 1.5, bottomTrailingRadius: corner * 1.5, topTrailingRadius: corner, style: .continuous)
        VStack(spacing: 0) {
            HStack(spacing: bar * 0.2) {
                ForEach([0xFF6259, 0xFFC130, 0x33CC4B], id: \.self) { c in
                    Circle().fill(Color(red: Double(c >> 16) / 255, green: Double(c >> 8 & 255) / 255, blue: Double(c & 255) / 255))
                        .overlay(Circle().strokeBorder(Color.outline, lineWidth: line * 0.5)).frame(width: bar * 0.46, height: bar * 0.46)
                }
                Spacer(minLength: 0)
            }.padding(.leading, bar * 0.5).padding(.top, line * 0.7).frame(height: bar).background(top)
            inside().frame(maxWidth: .infinity, maxHeight: .infinity)
                .background(LinearGradient(colors: night ? [Color(red: 1, green: 0.71, blue: 0.36), Color(red: 1, green: 0.93, blue: 0.75)] : [Color(red: 0.4, green: 0.6, blue: 0.9), Color(red: 0.86, green: 0.93, blue: 0.99)], startPoint: .top, endPoint: .bottom))
                .clipShape(RoundedRectangle(cornerRadius: corner * 0.5))
                .overlay(RoundedRectangle(cornerRadius: corner * 0.5).strokeBorder(Color.outline, lineWidth: line * 0.7))
                .padding(corner * 0.42)
                .background(night ? Color(red: 0.66, green: 0.54, blue: 0.65) : Color(red: 0.97, green: 0.93, blue: 0.85))
                .overlay(alignment: .top) { Color.outline.opacity(0.7).frame(height: line * 0.6) }
            low.frame(height: base).overlay(alignment: .top) { Color.outline.opacity(0.6).frame(height: line * 0.6) }
        }
        .clipShape(shape).overlay(shape.strokeBorder(Color.outline, lineWidth: line))
    }
}

/// The wheels and arms that hold a cabin. They touch the cable near the top.
struct Hanger: View {
    var body: some View {
        Canvas { g, size in
            g.scaleBy(x: size.width / 60, y: size.height / 48)
            var arms = Path()
            arms.move(to: CGPoint(x: 30, y: 12)); arms.addLine(to: CGPoint(x: 30, y: 30))
            arms.move(to: CGPoint(x: 17, y: 50)); arms.addLine(to: CGPoint(x: 30, y: 28)); arms.addLine(to: CGPoint(x: 43, y: 50))
            func c(_ h: String) -> GraphicsContext.Shading { .color(Color(nsColor: NSColor(hex: h)!)) }
            for (h, w) in [("#2A2140", 8.0), ("#6B6F96", 4), ("#B9C2E4", 1.2)] { g.stroke(arms, with: c(h), style: StrokeStyle(lineWidth: w, lineCap: .round, lineJoin: .round)) }
            let box = Path(roundedRect: CGRect(x: 17, y: 4, width: 26, height: 11), cornerRadius: 4.5)
            g.fill(box, with: c("#4A4C73")); g.stroke(box, with: c("#2A2140"), lineWidth: 2.2)
            for x in [23.0, 37] {
                let w = Path(ellipseIn: CGRect(x: x - 4.8, y: 1.2, width: 9.6, height: 9.6))
                g.fill(w, with: c("#7F84AE")); g.stroke(w, with: c("#2A2140"), lineWidth: 2.2)
            }
        }.accessibilityHidden(true)
    }
}

/// Straight cable for rows of cabins.
struct Cable: View {
    var body: some View {
        ZStack {
            Rectangle().fill(Color.outline).frame(height: 3.6)
            Rectangle().fill(Color(red: 0.55, green: 0.6, blue: 0.78)).frame(height: 1.1).offset(y: -0.6)
        }.accessibilityHidden(true)
    }
}

// MARK: The row, as the settings would lay it out

/// A small Mac with four windows, placed by the same code that places real ones. It follows every setting as you change it.
struct RowPreview: View {
    enum Hint: String { case click = "Click a window to focus it.", scroll = "Scroll here to try it." }
    var config: Config
    var hint: Hint
    var showsFocus = false
    @State private var strip: Strip?
    @Environment(\.colorScheme) private var scheme
    @Environment(\.accessibilityReduceMotion) private var still

    private static let mac = Rect(0, 0, 1440, 860), k = 0.185, widths = [0.42, 0.5, 0.36, 0.46]

    private func made(_ old: Strip? = nil) -> Strip {
        var s = Strip(area: Self.mac, options: config.layout)
        for (i, w) in Self.widths.enumerated() { s.insert(WindowID(i + 1), width: s.points(forRatio: config.layout.defaultWidth > 0 ? config.layout.defaultWidth : w)) }
        s.scroll = old?.scroll ?? 0
        _ = s.setFocus(old?.focusedWindow ?? 2); s.reveal()
        return s
    }

    var body: some View {
        let s = strip ?? made(), slots = s.slots(), k = Self.k, screen = CGSize(width: Self.mac.w * k, height: Self.mac.h * k)
        GeometryReader { g in
            let left = (g.size.width - screen.width) / 2, top = 35.0
            ZStack(alignment: .topLeading) {
                Scenery(mid: 0.44, front: 0.2, deep: 1.1)
                Cable().frame(width: g.size.width, height: 4).offset(y: 14)
                RoundedRectangle(cornerRadius: 9).fill(.black.opacity(0.16)).frame(width: screen.width, height: screen.height).offset(x: left, y: top)
                ForEach(s.windows, id: \.self) { id in
                    if let r = slots[id]?.rect(atScroll: s.scroll) {
                        let on = id == s.focusedWindow, x = left + r.x * k, w = r.w * k, h = r.h * k
                        let seen = max(0, min(x + w, left + screen.width) - max(x, left)) / w
                        window(id, on: on, w: w, h: h).opacity(0.28 + 0.72 * min(1, seen * 1.4))
                            .offset(x: x, y: top + r.y * k)
                            .overlay(alignment: .topLeading) {
                                Hanger().frame(width: 32, height: 26).offset(x: x + w / 2 - 16, y: 11).opacity(0.35 + 0.65 * min(1, seen * 1.4)).allowsHitTesting(false)
                            }
                            .zIndex(on ? 2 : 1)
                    }
                }
                RoundedRectangle(cornerRadius: 11).strokeBorder(.white.opacity(0.9), lineWidth: 2)
                    .frame(width: screen.width + 4, height: screen.height + 4).offset(x: left - 2, y: top - 2).allowsHitTesting(false).zIndex(3)
                Text(hint.rawValue).font(.system(size: 11.5, weight: .medium)).foregroundStyle(.white)
                    .padding(.horizontal, 9).padding(.vertical, 3).background(Capsule().fill(.black.opacity(0.42)))
                    .frame(width: g.size.width, height: g.size.height - 8, alignment: .bottom).allowsHitTesting(false).zIndex(4)
                if hint == .scroll { ScrollCatcher { slide($0, ended: $1) }.zIndex(5) }
            }
        }
        .frame(height: 222).clipped()
        .animation(still ? nil : .spring(response: 0.42, dampingFraction: 0.86), value: strip?.focusedWindow)
        .animation(still ? nil : .spring(response: 0.3, dampingFraction: 0.9), value: config.layout)
        .onAppear { strip = made() }
        .onChange(of: config.layout) { strip = made(strip) }
        .accessibilityElement().accessibilityLabel("Preview of your windows with these settings")
    }

    private func window(_ id: WindowID, on: Bool, w: Double, h: Double) -> some View {
        let color = NSColor(hex: config.borderColor) ?? .controlAccentColor, ring = max(1.2, config.borderWidth * 0.55), dimmed = showsFocus && !on ? config.dim : 0
        return Button { focus(id) } label: { Cabin(paint: Int(id) - 1, bar: 15, base: 10, corner: 8, line: 1.8) {
            Drawing(parts: Glyph.riders[(Int(id) + 2) % 4], grid: CGRect(x: -24, y: -42, width: 48, height: 42), lit: scheme == .dark ? Color(red: 0.37, green: 0.17, blue: 0.145) : Color(red: 0.17, green: 0.21, blue: 0.37))
                .foregroundStyle(scheme == .dark ? Color(red: 0.48, green: 0.23, blue: 0.18) : Color(red: 0.27, green: 0.34, blue: 0.56)).padding(.top, 14)
        }
        .frame(width: w, height: h)
        .overlay(RoundedRectangle(cornerRadius: 9).fill(.black.opacity(dimmed)))
        .overlay { if showsFocus && on && config.border { RoundedRectangle(cornerRadius: 9 + ring).strokeBorder(Color(nsColor: color), lineWidth: ring).padding(-ring) } }
        .contentShape(Rectangle()) }.buttonStyle(.plain)
        .onHover { if $0, showsFocus, config.focusFollowsMouse { focus(id) } }
    }

    private func focus(_ id: WindowID) {
        guard var s = strip, s.focusedWindow != id else { return }
        let was = s.focus
        _ = s.setFocus(id); s.reveal(previous: was); strip = s
    }

    private func slide(_ d: Double, ended: Bool) {
        guard var s = strip else { return }
        if ended { s.land(at: s.scroll) } else {
            let b = s.scrollBounds()
            s.scroll = min(max(s.scroll - d * config.scrollSpeed * 1.4 * (config.naturalSwipe ? 1 : -1) / Self.k * 0.55, b.lowerBound), b.upperBound)
        }
        if ended && !still { withAnimation(.spring(response: 0.4, dampingFraction: 0.85)) { strip = s } } else { strip = s }
    }
}

/// Hears scrolling over the preview.
private struct ScrollCatcher: NSViewRepresentable {
    var moved: (Double, Bool) -> Void
    func makeNSView(context: Context) -> Catcher { let v = Catcher(); v.moved = moved; return v }
    func updateNSView(_ v: Catcher, context: Context) { v.moved = moved }

    final class Catcher: NSView {
        var moved: ((Double, Bool) -> Void)?
        private var timer: Timer?
        override func scrollWheel(with e: NSEvent) {
            moved?(abs(e.scrollingDeltaX) >= abs(e.scrollingDeltaY) ? e.scrollingDeltaX : e.scrollingDeltaY, false)
            timer?.invalidate()
            timer = Timer.scheduledTimer(withTimeInterval: 0.12, repeats: false) { [weak self] _ in self?.moved?(0, true) }
        }
    }
}
