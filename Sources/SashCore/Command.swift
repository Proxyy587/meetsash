import Foundation

/// Every action Sash can perform. Shortcuts, the menu-bar board, `sash://` URLs and `sashctl` all end up here.
public enum Command: Equatable, Hashable, Sendable {
    case focus(Direction), focusFirst, focusLast, jump(Int)
    case move(Direction)
    case cycleWidth(backwards: Bool), width(Double), fullWidth, matchWidths
    case stack, unstack, tabs, equalize, center
    case float, raiseFloating
    case nextDisplay, focusDisplay
    case tuck
    /// Things that open on screen: the board of layouts, and the map of every window.
    case station, map
    /// Saved setups, by their number or their name.
    case setup(Int), setupNamed(String)
    case grid(GridShape), strip
    case start, stop, toggle

    /// Parses the words form, e.g. `focus east`, `width 0.5`, `layout 2+1`.
    public init?(words: [String]) {
        let w = words.map { $0.lowercased() }
        guard let verb = w.first else { return nil }
        let arg = w.count > 1 ? w[1] : nil
        func direction(_ s: String?) -> Direction? {
            switch s {
            case "west", "left", "previous", "prev": .west
            case "east", "right", "next": .east
            case "north", "up": .north
            case "south", "down": .south
            default: nil
            }
        }
        switch verb {
        case "focus":
            if arg == "first" { self = .focusFirst } else if arg == "last" { self = .focusLast }
            else if arg == "display" { self = .focusDisplay }
            else if let d = direction(arg) { self = .focus(d) } else { return nil }
        case "move", "swap":
            guard let d = direction(arg) else { return nil }
            self = .move(d)
        case "jump":
            guard let n = arg.flatMap(Int.init), n >= 1, n <= 99 else { return nil }
            self = .jump(n)
        case "width":
            switch arg {
            case "cycle", nil: self = .cycleWidth(backwards: false)
            case "cycle-back": self = .cycleWidth(backwards: true)
            case "full": self = .fullWidth
            case "match": self = .matchWidths
            default:
                guard let r = arg.flatMap(Double.init), r >= 0.05, r <= 1 else { return nil }
                self = .width(r)
            }
        case "stack": self = .stack
        case "unstack": self = .unstack
        case "tabs": self = .tabs
        case "equalize": self = .equalize
        case "center", "centre": self = .center
        case "float": self = .float
        case "raise-floating": self = .raiseFloating
        case "display": self = .nextDisplay
        case "tuck", "desktop": self = .tuck
        case "station": self = .station
        case "map": self = .map
        case "setup":
            // Links open setups but never save or delete them, so "open" is the only word understood here.
            let rest = Array(words.dropFirst().drop { $0.lowercased() == "open" })
            guard !rest.isEmpty else { return nil }
            if rest.count == 1, let n = Int(rest[0]), (1...99).contains(n) { self = .setup(n) } else { self = .setupNamed(rest.joined(separator: " ")) }
        case "layout", "grid":
            // "2+1" arrives as "2 1" from a URL query, where + means space.
            let name = w.dropFirst().joined(separator: "+")
            if ["strip", "chain"].contains(name) { self = .strip }
            else if let g = GridShape(rawValue: name) { self = .grid(g) } else { return nil }
        case "strip", "chain": self = .strip
        case "start", "on": self = .start
        case "stop", "off": self = .stop
        case "toggle": self = .toggle
        default: return nil
        }
    }

    /// `sash://focus?direction=east`, `sash://width?ratio=0.5`, `sash://layout?name=4`.
    public init?(url: URL) {
        guard url.scheme?.lowercased() == "sash", let verb = url.host ?? url.pathComponents.first else { return nil }
        let values = URLComponents(url: url, resolvingAgainstBaseURL: false)?.queryItems?.compactMap(\.value) ?? []
        let path = url.pathComponents.filter { $0 != "/" }
        self.init(words: [verb] + (url.host == nil ? Array(path.dropFirst()) : path)
                  + values.flatMap { $0.split(separator: " ").map(String.init) })
    }

    public static let usage = """
    sashctl: control Sash from a terminal

      focus west|east|north|south|first|last
      focus display                     go to the next display
      move west|east|north|south        swap with a neighbour
      jump N                            focus column N
      width cycle|cycle-back|full|match|0.05-1.0
      stack | unstack | tabs | equalize | center
      float | raise-floating
      display next                      send the window to the next display
      layout 2|3|2+1|1+2|4|5|6|strip
      tuck                              slide everything aside to see the desktop, and back
      station                           choose a layout for this window
      map                               open the map of every window
      setup NAME|N                      open a saved setup
      setup save NAME | delete NAME | list
      start | stop | toggle
      board                             open or close the menu-bar board
      settings [pane]                   open Settings, for example: settings shortcuts
      feedback                          write to us
      list                              print the strips as JSON
      status                            print whether Sash is managing windows
    """
}

public struct Modifiers: OptionSet, Hashable, Sendable {
    public let rawValue: Int
    public init(rawValue: Int) { self.rawValue = rawValue }
    public static let control = Modifiers(rawValue: 1), option = Modifiers(rawValue: 2)
    public static let shift = Modifiers(rawValue: 4), command = Modifiers(rawValue: 8)
}

/// A shortcut such as `ctrl+alt+right`. The key is a name or character, resolved per keyboard layout.
public struct Chord: Hashable, Sendable {
    public var modifiers: Modifiers
    public var key: String
    public init(_ modifiers: Modifiers, _ key: String) { self.modifiers = modifiers; self.key = key }

    public static let namedKeys: [String: String] = [
        "left": "←", "right": "→", "up": "↑", "down": "↓", "space": "Space", "tab": "⇥", "return": "↩",
        "escape": "⎋", "delete": "⌫", "home": "↖", "end": "↘", "pageup": "⇞", "pagedown": "⇟",
    ]

    public init?(_ text: String) {
        var parts = text.lowercased().split(separator: "+", omittingEmptySubsequences: false).map { $0.trimmingCharacters(in: .whitespaces) }
        if text.hasSuffix("++") { parts.removeLast(2); parts.append("+") }
        guard let key = parts.popLast(), !key.isEmpty else { return nil }
        var m: Modifiers = []
        for p in parts {
            switch p {
            case "ctrl", "control": m.insert(.control)
            case "alt", "opt", "option": m.insert(.option)
            case "shift": m.insert(.shift)
            case "cmd", "command": m.insert(.command)
            default: return nil
            }
        }
        let isFunction = key.hasPrefix("f") && (1...20).contains(Int(key.dropFirst()) ?? 0)
        guard key.count == 1 || Self.namedKeys[key] != nil || isFunction else { return nil }
        self.init(m, key)
    }

    public var text: String {
        var p: [String] = []
        if modifiers.contains(.control) { p.append("ctrl") }
        if modifiers.contains(.option) { p.append("alt") }
        if modifiers.contains(.shift) { p.append("shift") }
        if modifiers.contains(.command) { p.append("cmd") }
        return (p + [key]).joined(separator: "+")
    }

    /// Glyphs for display, one per key cap, in the order macOS prints them.
    public var caps: [String] {
        var p: [String] = []
        if modifiers.contains(.control) { p.append("⌃") }
        if modifiers.contains(.option) { p.append("⌥") }
        if modifiers.contains(.shift) { p.append("⇧") }
        if modifiers.contains(.command) { p.append("⌘") }
        return p + [Self.namedKeys[key] ?? key.uppercased()]
    }

    /// The shortcut in words, for VoiceOver and for searching, such as "Control Option Left Arrow".
    public var spoken: String {
        var p: [String] = []
        if modifiers.contains(.control) { p.append("Control") }
        if modifiers.contains(.option) { p.append("Option") }
        if modifiers.contains(.shift) { p.append("Shift") }
        if modifiers.contains(.command) { p.append("Command") }
        let names = ["left": "Left Arrow", "right": "Right Arrow", "up": "Up Arrow", "down": "Down Arrow", "pageup": "Page Up", "pagedown": "Page Down",
                     "[": "Left Bracket", "]": "Right Bracket", "\\": "Backslash", "'": "Apostrophe"]
        return (p + [names[key] ?? key.capitalized]).joined(separator: " ")
    }
}

public enum ShortcutStyle: String, CaseIterable, Sendable {
    case arrows, vim, option, commandOption = "command-option"
    public var title: String {
        switch self {
        case .arrows: "⌃⌥ Arrows"
        case .vim: "⌃⌥ Vim (H J K L)"
        case .option: "⌥ Option"
        case .commandOption: "⌘⌥"
        }
    }
}

/// A bindable action with its settings key, label and default chord for each style.
public struct ShortcutAction: Identifiable, Sendable {
    public let id: String
    public let title: String
    public let section: String
    public let command: Command
    let chord: @Sendable (ShortcutStyle) -> Chord

    public func defaultChord(_ style: ShortcutStyle) -> Chord { chord(style) }

    static func base(_ s: ShortcutStyle) -> Modifiers {
        switch s {
        case .arrows, .vim: [.control, .option]
        case .option: [.option]
        case .commandOption: [.command, .option]
        }
    }

    init(_ id: String, _ title: String, _ section: String, _ command: Command, _ key: String, shift: Bool = false, vim: String? = nil) {
        self.id = id; self.title = title; self.section = section; self.command = command
        chord = { style in
            Chord(Self.base(style).union(shift ? .shift : []), style == .vim ? vim ?? key : key)
        }
    }

    init(grid id: String, _ title: String, _ command: Command, _ key: String) {
        self.id = id; self.title = title; section = "Layouts"; self.command = command
        chord = { _ in Chord([.command, .control], key) }
    }

    public static let all: [ShortcutAction] = {
        var a: [ShortcutAction] = [
            .init("focus-left", "Focus previous column", "Focus", .focus(.west), "left", vim: "h"),
            .init("focus-right", "Focus next column", "Focus", .focus(.east), "right", vim: "l"),
            .init("focus-up", "Focus up in a stack", "Focus", .focus(.north), "up", vim: "k"),
            .init("focus-down", "Focus down in a stack", "Focus", .focus(.south), "down", vim: "j"),
            .init("focus-first", "Focus first column", "Focus", .focusFirst, "["),
            .init("focus-last", "Focus last column", "Focus", .focusLast, "]"),
            .init("focus-display", "Go to the next display", "Focus", .focusDisplay, "g"),
            .init("map", "Open the map", "Focus", .map, "m"),
        ]
        a += (1...9).map { .init("jump-\($0)", "Focus column \($0)", "Focus", .jump($0), "\($0)") }
        a += [
            .init("move-left", "Move column left", "Arrange", .move(.west), "left", shift: true, vim: "h"),
            .init("move-right", "Move column right", "Arrange", .move(.east), "right", shift: true, vim: "l"),
            .init("move-up", "Move up in a stack", "Arrange", .move(.north), "up", shift: true, vim: "k"),
            .init("move-down", "Move down in a stack", "Arrange", .move(.south), "down", shift: true, vim: "j"),
            .init("stack", "Stack into the column on the left", "Arrange", .stack, "s"),
            .init("unstack", "Unstack", "Arrange", .unstack, "s", shift: true),
            .init("tabs", "Turn a stack into tabs", "Arrange", .tabs, "t"),
            .init("equalize", "Even out a stack", "Arrange", .equalize, "0"),
            .init("center", "Centre the column", "Arrange", .center, "c"),
            .init("float", "Float or return a window", "Arrange", .float, "space"),
            .init("raise-floating", "Bring floating windows forward", "Arrange", .raiseFloating, "'"),
            .init("next-display", "Send to the next display", "Arrange", .nextDisplay, "n"),
            .init("tuck", "Slide everything aside, and back", "Arrange", .tuck, "d"),
            .init("cycle-width", "Next width", "Width", .cycleWidth(backwards: false), "r"),
            .init("cycle-width-back", "Previous width", "Width", .cycleWidth(backwards: true), "r", shift: true),
            .init("full-width", "Full width, and back", "Width", .fullWidth, "f"),
            .init("match-widths", "Match all columns to this width", "Width", .matchWidths, "b"),
            .init(grid: "layout-2", "Two side by side", .grid(.two), "2"),
            .init(grid: "layout-3", "Three in a row", .grid(.three), "3"),
            .init(grid: "layout-2+1", "Stack on the left, one tall", .grid(.leftStack), "left"),
            .init(grid: "layout-1+2", "One tall, stack on the right", .grid(.rightStack), "right"),
            .init(grid: "layout-4", "Four", .grid(.four), "4"),
            .init(grid: "layout-5", "Five", .grid(.five), "5"),
            .init(grid: "layout-6", "Six", .grid(.six), "6"),
            .init("station", "Choose a layout for this window", "Layouts", .station, "return"),
            .init(grid: "layout-strip", "Back to the strip", .strip, "\\"),
        ]
        a += (1...9).map { .init("setup-\($0)", "Open setup \($0)", "Setups", .setup($0), "\($0)", shift: true) }
        return a
    }()

    /// Short extras that shadow common app keys, so they are opt-in.
    public static let aliases: [(Chord, Command)] = [
        (Chord([.option], "left"), .focus(.west)), (Chord([.option], "right"), .focus(.east)),
        (Chord([.control], "tab"), .focus(.south)), (Chord([.control, .shift], "tab"), .focus(.north)),
    ]
}
