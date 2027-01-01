// A throwaway app with plain windows, used by scripts/live-test.sh. It quits by itself after two minutes.
import AppKit
let app = NSApplication.shared
app.setActivationPolicy(.regular)
var windows: [NSWindow] = []
/// Pretends to be a heavy app: milliseconds spent on every move, resize and activation.
final class Heavy: NSObject, NSWindowDelegate {
    var move = 0.0, size = 0.0, activate = 0.0
    private func work(_ ms: Double) { if ms > 0 { Thread.sleep(forTimeInterval: ms / 1000) } }
    func windowDidMove(_: Notification) { work(move) }
    func windowDidResize(_: Notification) { work(size) }
    /// When each window got the keyboard, in milliseconds on the system clock.
    var keys: [String] = []
    func windowDidBecomeKey(_ n: Notification) { keys.append(String(format: "%.1f %@", CACurrentMediaTime() * 1000, (n.object as! NSWindow).title)) }
    @objc func active(_: Notification) { work(activate) }
}
let heavy = Heavy()
NotificationCenter.default.addObserver(heavy, selector: #selector(Heavy.active), name: NSApplication.didBecomeActiveNotification, object: nil)
let tag = Bundle.main.bundleIdentifier!.suffix(1).uppercased()
func open(_ w: Double, _ h: Double, min: Double = 100, tabbed: Bool = false) {
    let i = Double(windows.count)
    let n = NSWindow(contentRect: NSRect(x: 120 + i * 90, y: 220 + i * 30, width: w, height: h), styleMask: [.titled, .closable, .resizable, .miniaturizable], backing: .buffered, defer: false)
    n.title = "\(tag)\(windows.count + 1)"; n.isReleasedWhenClosed = false; n.minSize = NSSize(width: min, height: 80)
    n.tabbingMode = tabbed ? .preferred : .disallowed
    n.backgroundColor = NSColor(hue: (tag == "A" ? 0.55 : 0.08) + i * 0.03, saturation: 0.35, brightness: 0.9, alpha: 1)
    n.delegate = heavy
    windows.append(n)
    if tabbed, let host = NSApp.keyWindow ?? windows.dropLast().last { host.tabbingMode = .preferred; host.addTabbedWindow(n, ordered: .above) }
    n.makeKeyAndOrderFront(nil)
}
DistributedNotificationCenter.default().addObserver(forName: .init("sash.fixture.\(tag)"), object: nil, queue: .main) { n in
    let p = (n.object as! String).split(separator: " ").map(String.init)
    func win(_ t: String) -> NSWindow? { windows.first { $0.title == t } }
    switch p[0] {
    case "open": open(Double(p[1])!, Double(p[2])!, min: p.count > 3 ? Double(p[3])! : 100)
    case "tab": open(500, 400, tabbed: true)
    case "hide": if let w = win(p[1]) { w.orderOut(nil) }
    case "close": win(p[1])?.close()
    case "min": win(p[1])?.miniaturize(nil)
    case "unmin": win(p[1])?.deminiaturize(nil)
    case "key": NSApp.activate(ignoringOtherApps: true); win(p[1])?.makeKeyAndOrderFront(nil)
    case "nudge": if let w = win(p[1]) { w.setFrameOrigin(NSPoint(x: w.frame.minX + 60, y: w.frame.minY + 40)) }
    case "place": win(p[1])?.setFrameOrigin(NSPoint(x: Double(p[2])!, y: 80))
    case "size": if let w = win(p[1]) { w.setFrame(NSRect(x: w.frame.minX, y: w.frame.minY, width: Double(p[2])!, height: w.frame.height), display: true) }
    case "panel": let a = NSPanel(contentRect: NSRect(x: 500, y: 500, width: 240, height: 120), styleMask: [.titled, .utilityWindow, .closable], backing: .buffered, defer: false); a.title = "panel"; a.isReleasedWhenClosed = false; windows.append(a); a.orderFront(nil)
    case "heavy": heavy.move = Double(p[1])!; heavy.size = Double(p[2])!; heavy.activate = Double(p[3])!
    case "keys": try? heavy.keys.joined(separator: "\n").write(toFile: p[1], atomically: true, encoding: .utf8)
    case "quit": NSApp.terminate(nil)
    default: break
    }
}
for (w, h) in tag == "A" ? [(640.0, 420.0), (500, 380)] : [(560.0, 400.0)] { open(w, h) }
Timer.scheduledTimer(withTimeInterval: 120, repeats: false) { _ in NSApp.terminate(nil) }
app.run()
