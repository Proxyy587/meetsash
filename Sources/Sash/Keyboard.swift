import AppKit
import Carbon.HIToolbox
import SashCore

/// Translates key names to key codes for whichever keyboard layout is active, so AZERTY, QWERTZ and Dvorak work.
enum KeyMap {
    private static let fixed: [String: Int] = [
        "left": kVK_LeftArrow, "right": kVK_RightArrow, "up": kVK_UpArrow, "down": kVK_DownArrow, "space": kVK_Space,
        "tab": kVK_Tab, "return": kVK_Return, "escape": kVK_Escape, "delete": kVK_Delete, "home": kVK_Home, "end": kVK_End,
        "pageup": kVK_PageUp, "pagedown": kVK_PageDown,
        "f1": kVK_F1, "f2": kVK_F2, "f3": kVK_F3, "f4": kVK_F4, "f5": kVK_F5, "f6": kVK_F6, "f7": kVK_F7, "f8": kVK_F8,
        "f9": kVK_F9, "f10": kVK_F10, "f11": kVK_F11, "f12": kVK_F12, "f13": kVK_F13, "f14": kVK_F14, "f15": kVK_F15,
        "f16": kVK_F16, "f17": kVK_F17, "f18": kVK_F18, "f19": kVK_F19, "f20": kVK_F20,
    ]
    /// US positions, for characters the active layout cannot type without Shift (digits on AZERTY, brackets on QWERTZ).
    private static let ansi: [String: Int] = [
        "0": kVK_ANSI_0, "1": kVK_ANSI_1, "2": kVK_ANSI_2, "3": kVK_ANSI_3, "4": kVK_ANSI_4, "5": kVK_ANSI_5, "6": kVK_ANSI_6,
        "7": kVK_ANSI_7, "8": kVK_ANSI_8, "9": kVK_ANSI_9, "[": kVK_ANSI_LeftBracket, "]": kVK_ANSI_RightBracket,
        "\\": kVK_ANSI_Backslash, "'": kVK_ANSI_Quote,
    ]
    private static var characters: [String: Int] = build()

    static func refresh() { characters = build() }
    static func code(_ key: String) -> Int? { fixed[key] ?? characters[key] ?? ansi[key] }
    static func name(_ code: Int) -> String? {
        fixed.first { $0.value == code }?.key ?? characters.first { $0.value == code }?.key
    }

    private static func build() -> [String: Int] {
        var out: [String: Int] = [:]
        // Input methods such as Japanese have no layout data of their own, so fall back to the Latin layout behind them.
        for source in [TISCopyCurrentKeyboardLayoutInputSource(), TISCopyCurrentASCIICapableKeyboardLayoutInputSource()] {
            guard let s = source?.takeRetainedValue(), let raw = TISGetInputSourceProperty(s, kTISPropertyUnicodeKeyLayoutData) else { continue }
            let data = Unmanaged<CFData>.fromOpaque(raw).takeUnretainedValue()
            guard let bytes = CFDataGetBytePtr(data) else { continue }
            bytes.withMemoryRebound(to: UCKeyboardLayout.self, capacity: 1) { layout in
                for code in 0..<127 where !(65...92).contains(code) {   // skip the numeric keypad
                    var dead: UInt32 = 0, n = 0, chars = [UniChar](repeating: 0, count: 4)
                    guard UCKeyTranslate(layout, UInt16(code), UInt16(kUCKeyActionDown), 0, UInt32(LMGetKbdType()),
                                         OptionBits(kUCKeyTranslateNoDeadKeysMask), &dead, 4, &n, &chars) == noErr, n == 1 else { continue }
                    let c = String(utf16CodeUnits: chars, count: 1).lowercased()
                    if let u = c.unicodeScalars.first, u.value > 32, u.value < 0xF700, u.value != 127, out[c] == nil { out[c] = code }
                }
            }
        }
        return out
    }
}

/// System-wide shortcuts through Carbon hot keys. macOS matches them itself, so typing never passes through Sash.
final class HotKeys {
    var onCommand: ((Command) -> Void)?
    private(set) var refused: Set<String> = []
    private var refs: [EventHotKeyRef] = []
    private var commands: [UInt32: Command] = [:]
    private var handler: EventHandlerRef?
    private var last: Config?

    init() {
        var spec = EventTypeSpec(eventClass: OSType(kEventClassKeyboard), eventKind: UInt32(kEventHotKeyPressed))
        InstallEventHandler(GetEventDispatcherTarget(), { _, event, ref in
            var id = EventHotKeyID()
            GetEventParameter(event, EventParamName(kEventParamDirectObject), EventParamType(typeEventHotKeyID), nil, MemoryLayout<EventHotKeyID>.size, nil, &id)
            let me = Unmanaged<HotKeys>.fromOpaque(ref!).takeUnretainedValue()
            if let c = me.commands[id.id] { me.onCommand?(c) }
            return noErr
        }, 1, &spec, Unmanaged.passUnretained(self).toOpaque(), &handler)
        DistributedNotificationCenter.default().addObserver(forName: .init(kTISNotifySelectedKeyboardInputSourceChanged as String), object: nil, queue: .main) { [weak self] _ in
            KeyMap.refresh()
            if let self, !self.refs.isEmpty, let c = self.last { self.register(c) }
        }
    }

    func register(_ config: Config) {
        unregister()
        last = config
        // Keys you chose yourself come first, so a new version never takes one of them for something else.
        for a in ShortcutAction.all.sorted(by: { config.custom[$0.id] != nil && config.custom[$1.id] == nil }) { if let c = config.chord(for: a), !add(c, a.command) { refused.insert(a.id) } }
        if config.aliases { for (c, command) in ShortcutAction.aliases { _ = add(c, command) } }
    }

    func unregister() {
        refs.forEach { UnregisterEventHotKey($0) }
        refs = []; commands = [:]; refused = []
    }

    private func add(_ c: Chord, _ command: Command) -> Bool {
        guard let code = KeyMap.code(c.key) else { return false }
        let id = UInt32(commands.count + 1)
        var ref: EventHotKeyRef?
        guard RegisterEventHotKey(UInt32(code), Self.carbon(c.modifiers), EventHotKeyID(signature: 0x53415348, id: id), GetEventDispatcherTarget(), 0, &ref) == noErr, let ref else { return false }
        refs.append(ref); commands[id] = command
        return true
    }

    static func carbon(_ m: Modifiers) -> UInt32 {
        UInt32((m.contains(.control) ? controlKey : 0) | (m.contains(.option) ? optionKey : 0)
            | (m.contains(.shift) ? shiftKey : 0) | (m.contains(.command) ? cmdKey : 0))
    }

    /// Shortcuts macOS itself has switched on, such as Spotlight or input source switching.
    struct SystemKey: Hashable { var code: Int; var modifiers: UInt32 }
    private static let arrows = [kVK_LeftArrow, kVK_RightArrow, kVK_UpArrow, kVK_DownArrow]
    /// Since macOS 15, Globe-Control-Option-Shift-arrow tiles windows. The list marks every arrow key as if Globe were held,
    /// so without this the same keys minus Globe would look taken.
    private static let globeTiling = 0x20000 | controlKey | optionKey | shiftKey
    static func systemKeys() -> Set<SystemKey> {
        var list: Unmanaged<CFArray>?
        guard CopySymbolicHotKeys(&list) == noErr, let keys = list?.takeRetainedValue() as? [[String: Any]] else { return [] }
        return Set(keys.compactMap {
            guard $0[kHISymbolicHotKeyEnabled as String] as? Bool == true, let code = $0[kHISymbolicHotKeyCode as String] as? Int,
                  let m = $0[kHISymbolicHotKeyModifiers as String] as? Int, !(arrows.contains(code) && m == globeTiling) else { return nil }
            return SystemKey(code: code, modifiers: UInt32(truncatingIfNeeded: m) & 0x1B00)
        })
    }
    static func key(for c: Chord) -> SystemKey? { KeyMap.code(c.key).map { SystemKey(code: $0, modifiers: carbon(c.modifiers)) } }
}
