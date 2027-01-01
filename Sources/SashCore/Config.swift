import Foundation

/// The small part of TOML that Sash needs. Edits rewrite single lines, so comments and order survive.
public struct TOMLFile: Sendable {
    public enum Value: Equatable, Sendable {
        case string(String), number(Double), bool(Bool), array([Value])

        var text: String {
            switch self {
            case .string(let s): "\"" + s.replacingOccurrences(of: "\\", with: "\\\\").replacingOccurrences(of: "\"", with: "\\\"") + "\""
            case .number(let n): n == n.rounded() && abs(n) < 1e9 ? String(Int(n)) : String((n * 10000).rounded() / 10000)
            case .bool(let b): b ? "true" : "false"
            case .array(let a): "[" + a.map(\.text).joined(separator: ", ") + "]"
            }
        }
    }

    public private(set) var lines: [String]
    public private(set) var values: [String: [String: Value]] = [:]
    /// Lines that could not be read, as 1-based numbers.
    public private(set) var badLines: [Int] = []

    public init(_ text: String) {
        lines = text.components(separatedBy: "\n")
        parse()
    }

    public var text: String { lines.joined(separator: "\n") }

    private mutating func parse() {
        values = [:]; badLines = []
        var section = ""
        for (i, raw) in lines.enumerated() {
            let line = Self.stripComment(raw).trimmingCharacters(in: .whitespaces)
            if line.isEmpty { continue }
            if line.hasPrefix("["), line.hasSuffix("]"), !line.contains("=") {
                section = String(line.dropFirst().dropLast()).trimmingCharacters(in: .whitespaces)
                continue
            }
            guard let (k, v) = Self.split(line), let value = Self.value(v) else { badLines.append(i + 1); continue }
            values[section, default: [:]][k] = value
        }
    }

    private static func stripComment(_ s: String) -> String {
        var quoted = false, escaped = false
        for i in s.indices {
            let c = s[i]
            if escaped { escaped = false; continue }
            if c == "\\" && quoted { escaped = true } else if c == "\"" { quoted.toggle() }
            else if c == "#" && !quoted { return String(s[..<i]) }
        }
        return s
    }

    private static func split(_ line: String) -> (String, String)? {
        var quoted = false
        for i in line.indices {
            if line[i] == "\"" { quoted.toggle() }
            if line[i] == "=" && !quoted {
                let k = line[..<i].trimmingCharacters(in: .whitespaces).trimmingCharacters(in: CharacterSet(charactersIn: "\""))
                return k.isEmpty ? nil : (k, line[line.index(after: i)...].trimmingCharacters(in: .whitespaces))
            }
        }
        return nil
    }

    private static func value(_ s: String) -> Value? {
        if s == "true" { return .bool(true) }
        if s == "false" { return .bool(false) }
        if s.hasPrefix("\""), s.hasSuffix("\""), s.count >= 2 {
            var out = "", escaped = false
            for c in s.dropFirst().dropLast() {
                if escaped { out.append(c); escaped = false } else if c == "\\" { escaped = true } else if c == "\"" { return nil } else { out.append(c) }
            }
            return .string(out)
        }
        if s.hasPrefix("["), s.hasSuffix("]") {
            let inner = s.dropFirst().dropLast().trimmingCharacters(in: .whitespaces)
            if inner.isEmpty { return .array([]) }
            let parts = inner.split(separator: ",").map { $0.trimmingCharacters(in: .whitespaces) }.filter { !$0.isEmpty }
            let parsed = parts.compactMap { value($0) }
            return parsed.count == parts.count ? .array(parsed) : nil
        }
        return Double(s).flatMap { $0.isFinite ? .number($0) : nil }
    }

    private static func quoteKey(_ k: String) -> String {
        k.allSatisfy { $0.isLetter || $0.isNumber || $0 == "_" || $0 == "-" } ? k : "\"\(k)\""
    }

    /// Sets one key, or removes it when `value` is nil, leaving every other line alone.
    public mutating func set(_ section: String, _ key: String, _ value: Value?) {
        var current = "", sectionEnd: Int?, found: Int?
        for (i, raw) in lines.enumerated() {
            let line = Self.stripComment(raw).trimmingCharacters(in: .whitespaces)
            if line.hasPrefix("["), line.hasSuffix("]"), !line.contains("=") {
                current = String(line.dropFirst().dropLast()).trimmingCharacters(in: .whitespaces)
                if current == section { sectionEnd = i }
            } else if current == section, !line.isEmpty {
                sectionEnd = i
                if Self.split(line)?.0 == key { found = i }
            }
        }
        if let value {
            var new = "\(Self.quoteKey(key)) = \(value.text)"
            if let f = found {
                let code = Self.stripComment(lines[f])
                if code.count < lines[f].count { new += "  " + lines[f].dropFirst(code.count) }
                lines[f] = new
            } else if let e = sectionEnd { lines.insert(new, at: e + 1) } else {
                while lines.last?.isEmpty == true { lines.removeLast() }
                lines += ["", "[\(section)]", new, ""]
            }
        } else if let f = found { lines.remove(at: f) }
        parse()
    }

    func number(_ s: String, _ k: String) -> Double? { if case .number(let n)? = values[s]?[k] { n } else { nil } }
    func bool(_ s: String, _ k: String) -> Bool? { if case .bool(let b)? = values[s]?[k] { b } else { nil } }
    func string(_ s: String, _ k: String) -> String? { if case .string(let t)? = values[s]?[k] { t } else { nil } }
}

public struct Config: Equatable, Sendable {
    public var layout = LayoutOptions()
    public var animationMs = 260.0
    public var border = true
    public var borderWidth = 3.0
    /// Hex colour, or empty for the system accent.
    public var borderColor = Config.brandColor
    public static let brandColor = "#F2452D"
    public var dim = 0.0
    public var miniMap = true
    public var focusFollowsMouse = false
    /// 0 is off, otherwise 3 or 4.
    public var swipeFingers = 0
    public var naturalSwipe = true
    public var optionScroll = true
    public var scrollSpeed = 1.0
    public var restoreSession = true
    public var startOnLaunch = true
    public var autoUpdate = true
    public var groupNativeTabs = true
    public var style = ShortcutStyle.arrows
    public var aliases = false
    /// Changed shortcuts by action ID. An empty string means the shortcut is cleared.
    public var custom: [String: String] = [:]
    public var apps: [String: AppRule] = [:]

    public static let defaultRules: [String: AppRule] = [
        "com.apple.systempreferences": .float, "com.apple.calculator": .float,
        "com.apple.ScreenSharing.Launcher": .float, "com.apple.archiveutility": .float,
        "com.apple.FontBook": .manage, "com.apple.print.PrintCenter": .float,
        "com.apple.PhotoBooth": .float, "com.apple.Stickies": .float, "com.apple.installer": .float,
        "com.apple.ColorSyncUtility": .float, "com.apple.DigitalColorMeter": .float,
        "com.1password.1password": .float,
    ]

    public init() {}

    public init(_ t: TOMLFile) {
        func clamp(_ v: Double, _ r: ClosedRange<Double>) -> Double { min(max(v, r.lowerBound), r.upperBound) }
        if let n = t.number("layout", "gap_inner") { layout.gapInner = clamp(n, 0...64).rounded() }
        if let n = t.number("layout", "gap_outer") { layout.gapOuter = clamp(n, 0...64).rounded() }
        if let n = t.number("layout", "sliver_width") { layout.sliver = clamp(n, 1...40).rounded() }
        if let n = t.number("layout", "default_column_width") { layout.defaultWidth = clamp(n, 0...1) }
        if let b = t.bool("layout", "center_when_fits") { layout.centerWhenFits = b }
        if let s = t.string("layout", "center_focused_column"), let m = CenterMode(rawValue: s) { layout.center = m }
        if case .array(let a)? = t.values["layout"]?["preset_column_widths"] {
            let p = a.compactMap { if case .number(let n) = $0 { n } else { nil } }.filter { $0 >= 0.05 && $0 <= 1 }
            if !p.isEmpty { layout.presets = p.sorted() }
        }
        if let n = t.number("look", "animation_ms") { animationMs = clamp(n, 0...1000) }
        if let b = t.bool("look", "focus_border") { border = b }
        if let n = t.number("look", "border_width") { borderWidth = clamp(n, 1...12) }
        if let s = t.string("look", "border_color") { borderColor = s }
        if let n = t.number("look", "dim_others") { dim = clamp(n, 0...0.8) }
        if let b = t.bool("look", "mini_map") { miniMap = b }
        if let b = t.bool("input", "focus_follows_mouse") { focusFollowsMouse = b }
        if let n = t.number("input", "finger_swipe") { swipeFingers = n == 3 || n == 4 ? Int(n) : 0 }
        if let b = t.bool("input", "natural_direction") { naturalSwipe = b }
        if let b = t.bool("input", "option_scroll") { optionScroll = b }
        if let n = t.number("input", "scroll_speed") { scrollSpeed = clamp(n, 0.2...4) }
        if let b = t.bool("options", "restore_session") { restoreSession = b }
        if let b = t.bool("options", "start_on_launch") { startOnLaunch = b }
        if let b = t.bool("options", "auto_update") { autoUpdate = b }
        if let b = t.bool("options", "disable_native_tabs") { groupNativeTabs = !b }
        if let s = t.string("shortcuts", "style"), let v = ShortcutStyle(rawValue: s) { style = v }
        if let b = t.bool("shortcuts", "short_aliases") { aliases = b }
        for (k, v) in t.values["shortcuts.custom"] ?? [:] { if case .string(let s) = v { custom[k] = s } }
        for (k, v) in t.values["apps"] ?? [:] { if case .string(let s) = v, let r = AppRule(rawValue: s) { apps[k] = r } }
    }

    public func rule(for bundleID: String?) -> AppRule? {
        guard let b = bundleID else { return nil }
        return apps[b] ?? Self.defaultRules[b]
    }

    public func chord(for a: ShortcutAction) -> Chord? {
        guard let c = custom[a.id] else { return a.defaultChord(style) }
        return c.isEmpty ? nil : Chord(c) ?? a.defaultChord(style)
    }

    /// Actions that share a chord with another action.
    public func conflicts() -> Set<String> {
        let pairs = ShortcutAction.all.compactMap { a in chord(for: a).map { ($0, a.id) } }
        return Set(Dictionary(grouping: pairs, by: \.0).values.filter { $0.count > 1 }.flatMap { $0.map(\.1) })
    }

    public static let template = """
    # Sash settings. Changes here apply as soon as you save, and the Settings window edits the same file.

    [layout]
    gap_inner = 8
    gap_outer = 8
    # Pixels of an off-screen window left showing. macOS does not allow zero.
    sliver_width = 5
    # Widths that the "next width" shortcut steps through.
    preset_column_widths = [0.25, 0.3333, 0.5, 0.6667, 0.75, 1]
    # Width for new windows, 0 to 1. 0 keeps the size each window opened at.
    default_column_width = 0
    # "never", "on-overflow" or "always"
    center_focused_column = "on-overflow"
    center_when_fits = true

    [look]
    animation_ms = 260
    focus_border = true
    border_width = 3
    # Any hex colour. Leave it empty ("") to follow the system accent colour.
    border_color = "#F2452D"
    # 0 is off. 0.3 darkens unfocused windows a little.
    dim_others = 0
    mini_map = true

    [input]
    # Hold Option and scroll with two fingers to slide the strip.
    option_scroll = true
    # 0 is off, or 3 or 4 fingers. Free the matching macOS gesture first.
    finger_swipe = 0
    natural_direction = true
    scroll_speed = 1
    focus_follows_mouse = false

    [options]
    start_on_launch = true
    restore_session = true
    # Looks for a new version on GitHub once a day, and puts it in place when Sash quits.
    auto_update = true
    disable_native_tabs = false

    [shortcuts]
    # "arrows", "vim", "option" or "command-option"
    style = "arrows"
    # Also use Option-arrows and Control-Tab. These shadow word jumps and browser tabs, so they are off.
    short_aliases = false

    [shortcuts.custom]
    # cycle-width = "ctrl+alt+w"

    [apps]
    # "com.example.app" = "float"   (or "ignore", or "manage")

    """
}
