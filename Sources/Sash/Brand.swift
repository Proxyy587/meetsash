import AppKit
import SashCore
import SwiftUI

/// Sash's colours, in one place. Vermilion marks what is focused or on. Marigold only ever means "look at this".
enum Brand {
    static let vermilion = NSColor(hex: "#F2452D")!
    /// One step darker, so white text on it stays readable.
    static let vermilionDeep = NSColor(hex: "#C8301A")!
    static let marigold = NSColor(hex: "#FFB52E")!
    static let ink = NSColor(hex: "#10131A")!
    static let slate = NSColor(hex: "#5B6472")!
    static let mist = NSColor(hex: "#EEF1F5")!
    static let surface = NSColor(hex: "#171B24")!
    /// The outline of everything painted.
    static let line = NSColor(hex: "#2A2140")!

    /// Vermilion for text and controls: the darker step on light backgrounds, where the bright one is hard to read.
    static let text = adaptive(light: vermilionDeep, dark: NSColor(hex: "#FF7A5F")!)
    static let warning = adaptive(light: NSColor(hex: "#A86400")!, dark: marigold)
    /// Unselected shapes in the board.
    static let quiet = adaptive(light: slate.withAlphaComponent(0.28), dark: mist.withAlphaComponent(0.2))
    /// Behind everything in Sash's own windows: the website's page by day, and its night sky in dark mode.
    static let page = adaptive(light: NSColor(hex: "#F5F7FA")!, dark: NSColor(hex: "#15132E")!)

    /// Cards and tiles that lie on the page.
    static let tile = adaptive(light: .white, dark: NSColor(hex: "#25224A")!)

    static let repository = URL(string: "https://github.com/Proxyy587/meetsash")!

    static func adaptive(light: NSColor, dark: NSColor) -> NSColor {
        NSColor(name: nil) { $0.isDark ? dark : light }
    }

    /// The sky from the website, from top to bottom.
    static func sky(night: Bool) -> [(NSColor, Double)] {
        (night ? [("#0F1130", 0), ("#2A2461", 0.26), ("#6D4486", 0.5), ("#C9688A", 0.68), ("#FF9D72", 0.86)]
            : [("#2444A6", 0), ("#3763C8", 0.32), ("#6699E6", 0.6), ("#BCD6F3", 0.84)]).map { (NSColor(hex: $0)!, $1) }
    }

    /// Cabin paint, with the darker band under the windows.
    static func paint(_ i: Int, night: Bool) -> (Color, Color) {
        let all = night ? [("#B8432F", "#6A2440"), ("#4558AB", "#2A2C62"), ("#B8843F", "#6E4545"), ("#3F6F6B", "#22405A"), ("#6C52A8", "#3A2B6B")]
            : [("#F2452D", "#B52A2E"), ("#4668B8", "#2C3C86"), ("#EBA53F", "#B8742F"), ("#3E7A66", "#24514F"), ("#7B5BB5", "#4C3787")]
        let p = all[i % all.count]
        return (Color(nsColor: NSColor(hex: p.0)!), Color(nsColor: NSColor(hex: p.1)!))
    }
}

extension NSAppearance { var isDark: Bool { bestMatch(from: [.aqua, .darkAqua]) == .darkAqua } }

extension Color {
    static let vermilion = Color(nsColor: Brand.vermilion)
    static let vermilionDeep = Color(nsColor: Brand.vermilionDeep)
    static let brandText = Color(nsColor: Brand.text)
    static let brandWarning = Color(nsColor: Brand.warning)
    static let ink = Color(nsColor: Brand.ink)
    static let outline = Color(nsColor: Brand.line)
    static let page = Color(nsColor: Brand.page)
    static let tile = Color(nsColor: Brand.tile)
}

// MARK: Pictures and type

/// Files from brand/ that scripts/package.sh copies into the app.
enum Art {
    private static let folder: URL? = {
        let bundled = Bundle.main.resourceURL?.appendingPathComponent("Art")
        #if DEBUG
        if bundled.map({ FileManager.default.fileExists(atPath: $0.path) }) != true {
            return URL(fileURLWithPath: #filePath).deletingLastPathComponent().appendingPathComponent("../../brand/app").standardized
        }
        #endif
        return bundled
    }()

    /// Pictures stay in memory only while something on screen shows them.
    private static let loaded = NSMapTable<NSString, CGImage>.strongToWeakObjects()

    static func picture(_ name: String) -> CGImage? {
        if let i = loaded.object(forKey: name as NSString) { return i }
        guard let u = folder?.appendingPathComponent(name + ".webp"), let s = CGImageSourceCreateWithURL(u as CFURL, nil),
              let i = CGImageSourceCreateImageAtIndex(s, 0, [kCGImageSourceShouldCacheImmediately: true] as CFDictionary) else { return nil }
        loaded.setObject(i, forKey: name as NSString)
        return i
    }

    /// Newsreader, the website's heading font. Without the files, headings fall back to the system's serif.
    static let hasType: Bool = {
        guard let folder else { return false }
        return ["Regular", "Italic"].allSatisfy { n in
            let f = "NewsreaderSash-\(n).ttf"
            let u = [folder.appendingPathComponent(f), folder.appendingPathComponent("../fonts/\(f)").standardized].first { FileManager.default.fileExists(atPath: $0.path) }
            return u.map { CTFontManagerRegisterFontsForURL($0 as CFURL, .process, nil) } ?? false
        }
    }()
}

/// A large heading. One word may lean, as on the website.
struct Heading: View {
    var text: String, em = "", size = 34.0
    init(_ text: String, em: String = "", size: Double = 34) { self.text = text; self.em = em; self.size = size }

    private func face(_ n: String) -> Font { Art.hasType ? .custom("NewsreaderSash-\(n)", fixedSize: size) : .system(size: size * 0.92, design: .serif) }
    var body: some View {
        (Text(text + (em.isEmpty ? "" : " ")).font(face("Regular")) + Text(em).font(face("Italic")))
            .tracking(-0.025 * size).accessibilityAddTraits(.isHeader)
    }
}

// MARK: Icons

/// An icon drawn for Sash: thin lines, rounded panes and one part lit. The shapes are in GlyphData.swift.
struct Glyph: View {
    struct Part {
        enum Kind { case inkLine, inkFill, litLine, litFill }
        var kind: Kind, path: Path, weight: Double?
        init(_ kind: Kind, _ d: String, _ weight: Double? = nil) { self.kind = kind; path = Glyph.path(d); self.weight = weight }
    }

    var name: Name
    var size = 18.0
    var lit: Color? = .vermilion

    init(_ name: Name, size: Double = 18, lit: Color? = .vermilion) { self.name = name; self.size = size; self.lit = lit }

    var body: some View { Drawing(parts: Self.drawn[name] ?? [], grid: CGRect(x: 0, y: 0, width: 24, height: 24), lit: lit).frame(width: size, height: size) }

    /// Reads the M, L, C and Z commands that the shapes are saved with.
    static func path(_ d: String) -> Path {
        var p = Path(), numbers: [Double] = [], word = "", command: Character = " "
        func number() { if let v = Double(word) { numbers.append(v) }; word = "" }
        func finish() {
            number()
            let q = stride(from: 0, to: numbers.count - 1, by: 2).map { CGPoint(x: numbers[$0], y: numbers[$0 + 1]) }
            switch command {
            case "M": p.move(to: q[0])
            case "L": q.forEach { p.addLine(to: $0) }
            case "C": p.addCurve(to: q[2], control1: q[0], control2: q[1])
            case "Z": p.closeSubpath()
            default: break
            }
            numbers = []
        }
        for c in d {
            if c.isLetter { finish(); command = c } else if c == " " { number() } else { if c == "-" { number() }; word.append(c) }
        }
        finish()
        return p
    }
}

/// Draws icon parts in the text colour, with the lit parts in `lit`.
struct Drawing: View {
    var parts: [Glyph.Part], grid: CGRect
    var lit: Color?, weight = 1.7
    @Environment(\.isEnabled) private var enabled

    var body: some View {
        Canvas { g, size in
            let k = min(size.width / grid.width, size.height / grid.height)
            // Centred, and standing on the bottom edge.
            g.translateBy(x: (size.width - grid.width * k) / 2, y: size.height - grid.height * k)
            g.scaleBy(x: k, y: k); g.translateBy(x: -grid.minX, y: -grid.minY)
            for p in parts {
                let bright = p.kind == .litLine || p.kind == .litFill
                let paint: GraphicsContext.Shading = bright && enabled ? lit.map { .color($0) } ?? .foreground : .foreground
                if p.kind == .inkFill || p.kind == .litFill { g.fill(p.path, with: paint) } else {
                    g.stroke(p.path, with: paint, style: StrokeStyle(lineWidth: p.weight ?? weight, lineCap: .round, lineJoin: .round))
                }
            }
        }.accessibilityHidden(true)
    }
}

/// Mark and name.
struct Logo: View {
    var body: some View {
        Drawing(parts: Glyph.logo, grid: CGRect(x: 4, y: 16, width: 299, height: 96), lit: .vermilion).aspectRatio(299 / 96, contentMode: .fit)
            .accessibilityElement().accessibilityLabel("Sash")
    }
}

// MARK: Controls

/// The website's round buttons.
struct Pill: ButtonStyle {
    enum Kind { case ink, light, clear, quiet }
    var kind = Kind.ink
    var small = false
    @Environment(\.colorScheme) private var scheme

    func makeBody(configuration c: Configuration) -> some View { Face(kind: kind == .ink && scheme == .dark ? .light : kind, small: small, configuration: c) }

    private struct Face: View {
        var kind: Kind, small: Bool, configuration: Configuration
        @State private var over = false
        @Environment(\.isEnabled) private var enabled
        @Environment(\.accessibilityReduceMotion) private var still
        var body: some View {
            configuration.label.font(.system(size: small ? 13 : 14, weight: .medium)).lineLimit(1)
                .foregroundStyle(kind == .light ? AnyShapeStyle(Color.ink) : kind == .quiet ? AnyShapeStyle(.primary) : AnyShapeStyle(.white))
                .padding(.horizontal, small ? 15 : 20).frame(height: small ? 30 : 40)
                .background(Capsule().fill(fill))
                .overlay(Capsule().strokeBorder(kind == .clear ? .white.opacity(0.5) : .primary.opacity(kind == .quiet ? 0.14 : 0), lineWidth: kind == .clear ? 1.2 : 1))
                .contentShape(Capsule()).opacity(enabled ? 1 : 0.45)
                .scaleEffect(configuration.isPressed && !still ? 0.96 : 1)
                .animation(.spring(response: 0.28, dampingFraction: 0.6), value: configuration.isPressed)
                .onHover { over = $0 }
        }
        private var fill: Color {
            switch kind {
            case .ink: over ? Color(red: 0.165, green: 0.19, blue: 0.235) : .ink
            case .light: over ? Color(red: 0.92, green: 0.94, blue: 0.975) : .white
            case .quiet: over ? .primary.opacity(0.09) : .tile
            case .clear: Color(red: 0.07, green: 0.12, blue: 0.4).opacity(over ? 0.55 : 0.34)
            }
        }
    }
}

/// The system switch turns grey in a panel that never takes focus, so the board has its own.
struct Switch: ToggleStyle {
    @Environment(\.accessibilityReduceMotion) private var still
    func makeBody(configuration c: Configuration) -> some View {
        Button { c.isOn.toggle() } label: {
            Capsule().fill(c.isOn ? Color.vermilion : .black.opacity(0.3)).overlay(Capsule().strokeBorder(.white.opacity(0.55), lineWidth: 1.2))
                .overlay(alignment: c.isOn ? .trailing : .leading) { Circle().fill(.white).shadow(color: .black.opacity(0.25), radius: 1.5, y: 1).padding(3) }
                .frame(width: 46, height: 26).contentShape(Capsule())
                .animation(still ? nil : .spring(response: 0.28, dampingFraction: 0.72), value: c.isOn)
        }.buttonStyle(.plain).accessibilityRepresentation { Toggle(isOn: c.$isOn) { c.label } }
    }
}

/// One shortcut, drawn as key caps and read out in words.
struct KeyCaps: View {
    var chord: Chord
    @Environment(\.colorScheme) private var scheme
    var body: some View {
        let dark = scheme == .dark
        HStack(spacing: 4) {
            ForEach(Array(chord.caps.enumerated()), id: \.offset) { _, k in
                Text(k).font(.system(size: 12, weight: .medium)).foregroundStyle(dark ? .white : Color.ink).frame(minWidth: 12)
                    .padding(.horizontal, 5).frame(height: 21)
                    .background {
                        RoundedRectangle(cornerRadius: 6).fill(dark ? Color.black.opacity(0.35) : Color.ink.opacity(0.17)).offset(y: 1.8)
                        RoundedRectangle(cornerRadius: 6).fill(dark ? Color(red: 0.25, green: 0.235, blue: 0.41) : .white)
                    }
                    .overlay(RoundedRectangle(cornerRadius: 6).strokeBorder(dark ? Color.white.opacity(0.12) : Color.ink.opacity(0.13), lineWidth: 0.8))
            }
        }
        .padding(.bottom, 2)
        .accessibilityElement(children: .ignore).accessibilityLabel(chord.spoken)
    }
}
