import AppKit
import ApplicationServices
import SashCore

// Two private symbols that every Mac window manager relies on. Both work with System Integrity Protection on.
@_silgen_name("_AXUIElementGetWindow")
private func _AXUIElementGetWindow(_ element: AXUIElement, _ id: UnsafeMutablePointer<CGWindowID>) -> AXError
@_silgen_name("GetProcessForPID")
private func GetProcessForPID(_ pid: pid_t, _ psn: UnsafeMutablePointer<ProcessSerialNumber>) -> OSStatus

/// Optional window-server calls, looked up at runtime so a macOS update cannot stop the app from launching.
enum SkyLight {
    private static let handle = dlopen("/System/Library/PrivateFrameworks/SkyLight.framework/SkyLight", RTLD_LAZY)
    private static func symbol<T>(_ name: String, _: T.Type) -> T? {
        dlsym(handle, name).map { unsafeBitCast($0, to: T.self) }
    }

    private static let connection: Int32 = symbol("SLSMainConnectionID", (@convention(c) () -> Int32).self)?() ?? 0
    private static let copyDisplaySpaces = symbol("SLSCopyManagedDisplaySpaces", (@convention(c) (Int32) -> Unmanaged<CFArray>?).self)
    private static let copyWindowSpaces = symbol("SLSCopySpacesForWindows", (@convention(c) (Int32, Int32, CFArray) -> Unmanaged<CFArray>?).self)
    private static let setFront = symbol("_SLPSSetFrontProcessWithOptions", (@convention(c) (UnsafeMutablePointer<ProcessSerialNumber>, UInt32, UInt32) -> Int32).self)
    private static let postEvent = symbol("SLPSPostEventRecordTo", (@convention(c) (UnsafeMutablePointer<ProcessSerialNumber>, UnsafeMutablePointer<UInt8>) -> Int32).self)

    struct Space { var id: UInt64; var isUser: Bool }

    /// The Space showing on each display and all the Spaces it has, keyed by display UUID.
    /// "Main" covers every display when Spaces span them.
    static func spaces() -> [String: (current: Space, all: Set<UInt64>)] {
        guard let list = copyDisplaySpaces?(connection)?.takeRetainedValue() as? [[String: Any]] else { return [:] }
        var out: [String: (current: Space, all: Set<UInt64>)] = [:]
        for d in list {
            guard let uuid = d["Display Identifier"] as? String, let s = d["Current Space"] as? [String: Any],
                  let id = (s["id64"] as? NSNumber)?.uint64Value else { continue }
            let all = (d["Spaces"] as? [[String: Any]] ?? []).compactMap { ($0["id64"] as? NSNumber)?.uint64Value }
            out[uuid] = (Space(id: id, isUser: (s["type"] as? NSNumber)?.intValue ?? 0 == 0), Set(all + [id]))
        }
        return out
    }

    /// The number Mission Control gives each Space on its display.
    static func spaceOrder() -> [UInt64: Int] {
        guard let list = copyDisplaySpaces?(connection)?.takeRetainedValue() as? [[String: Any]] else { return [:] }
        var out: [UInt64: Int] = [:]
        for d in list {
            var n = 0
            for s in d["Spaces"] as? [[String: Any]] ?? [] where (s["type"] as? NSNumber)?.intValue ?? 0 == 0 { n += 1; if let id = (s["id64"] as? NSNumber)?.uint64Value { out[id] = n } }
        }
        return out
    }

    static func spaces(of window: WindowID) -> [UInt64] {
        (copyWindowSpaces?(connection, 7, [NSNumber(value: window)] as CFArray)?.takeRetainedValue() as? [NSNumber])?.map(\.uint64Value) ?? []
    }

    /// Brings one window forward without dragging the app's other windows along.
    static func focus(pid: pid_t, window: WindowID) -> Bool {
        guard let setFront, let postEvent else { return false }
        var psn = ProcessSerialNumber()
        guard GetProcessForPID(pid, &psn) == noErr, setFront(&psn, window, 0x200) == 0 else { return false }
        var event = [UInt8](repeating: 0, count: 0xF8)
        event[0x04] = 0xF8; event[0x3A] = 0x10
        for i in 0x20..<0x30 { event[i] = 0xFF }
        withUnsafeBytes(of: window) { for (i, b) in $0.enumerated() { event[0x3C + i] = b } }
        event[0x08] = 0x01; _ = postEvent(&psn, &event)
        event[0x08] = 0x02; _ = postEvent(&psn, &event)
        return true
    }
}

extension Rect {
    var cg: CGRect { CGRect(x: x, y: y, width: w, height: h) }
    init(_ r: CGRect) { self.init(r.origin.x, r.origin.y, r.width, r.height) }
    var rounded: Rect { Rect(x.rounded(), y.rounded(), w.rounded(), h.rounded()) }
}

extension AXUIElement {
    var windowID: WindowID? {
        var id: CGWindowID = 0
        return _AXUIElementGetWindow(self, &id) == .success && id != 0 ? id : nil
    }

    /// One attribute and how the request went. `.cannotComplete` means the app did not answer in time.
    func fetch<T>(_ name: String, _: T.Type = T.self) -> (T?, AXError) {
        var v: CFTypeRef?
        let e = AXUIElementCopyAttributeValue(self, name as CFString, &v)
        return (e == .success ? v as? T : nil, e)
    }

    func get<T>(_ name: String, _: T.Type = T.self) -> T? { fetch(name, T.self).0 }

    func element(_ name: String) -> AXUIElement? {
        var v: CFTypeRef?
        guard AXUIElementCopyAttributeValue(self, name as CFString, &v) == .success, let v,
              CFGetTypeID(v) == AXUIElementGetTypeID() else { return nil }
        return (v as! AXUIElement)
    }

    /// Several attributes in one round trip.
    func fetch(_ names: [String]) -> ([Any?]?, AXError) {
        var out: CFArray?
        let e = AXUIElementCopyMultipleAttributeValues(self, names as CFArray, [], &out)
        guard e == .success, let list = out as? [Any] else { return (nil, e) }
        return (list.map { v in
            if CFGetTypeID(v as CFTypeRef) == AXValueGetTypeID(), AXValueGetType(v as! AXValue) == .axError { return nil }
            return v is NSNull ? nil : v
        }, e)
    }

    @discardableResult
    func set(_ name: String, _ value: CFTypeRef) -> Bool { AXUIElementSetAttributeValue(self, name as CFString, value) == .success }

    @discardableResult
    func setOrigin(_ r: Rect) -> Bool {
        var p = CGPoint(x: r.x, y: r.y)
        return set(kAXPositionAttribute, AXValueCreate(.cgPoint, &p)!)
    }
    @discardableResult
    func setSize(_ r: Rect) -> Bool {
        var s = CGSize(width: r.w, height: r.h)
        return set(kAXSizeAttribute, AXValueCreate(.cgSize, &s)!)
    }

    var frame: Rect? {
        guard let v = fetch([kAXPositionAttribute, kAXSizeAttribute]).0, v.count == 2 else { return nil }
        return Self.rect(v[0], v[1])
    }

    static func rect(_ position: Any?, _ size: Any?) -> Rect? {
        guard let position, let size, CFGetTypeID(position as CFTypeRef) == AXValueGetTypeID(),
              CFGetTypeID(size as CFTypeRef) == AXValueGetTypeID() else { return nil }
        var p = CGPoint.zero, s = CGSize.zero
        guard AXValueGetValue(position as! AXValue, .cgPoint, &p), AXValueGetValue(size as! AXValue, .cgSize, &s) else { return nil }
        return Rect(p.x, p.y, s.width, s.height)
    }
}
