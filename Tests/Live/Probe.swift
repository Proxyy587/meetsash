// Test helper. "frames": window positions straight from the window server. "send <tag> <words>": tells a fixture what to do.
import AppKit
let a = CommandLine.arguments
if a[1] == "send" {
    DistributedNotificationCenter.default().postNotificationName(.init("sash.fixture.\(a[2])"), object: a[3], userInfo: nil, deliverImmediately: true)
} else if a[1] == "frames" { frames() } else {
    // "serve": answers one line at a time, which saves starting a process for every look.
    setvbuf(stdout, nil, _IOLBF, 0)
    while let line = readLine() {
        let p = line.split(separator: " ", maxSplits: 2).map(String.init)
        switch p[0] {
        case "send": DistributedNotificationCenter.default().postNotificationName(.init("sash.fixture.\(p[1])"), object: p[2], userInfo: nil, deliverImmediately: true)
        case "front":
            let list = CGWindowListCopyWindowInfo([.optionOnScreenOnly, .excludeDesktopElements], kCGNullWindowID) as! [[String: Any]]
            print(list.first { $0["kCGWindowLayer"] as? Int == 0 && !($0["kCGWindowOwnerName"] as? String ?? "").hasPrefix("Sash ") && $0["kCGWindowOwnerName"] as? String != "Sash" }?["kCGWindowOwnerName"] ?? "")
        case "watch": watch(Double(p[1])!)
        default: frames()
        }
        print(".")
    }
}
func frames() {
    let list = CGWindowListCopyWindowInfo([.optionAll, .excludeDesktopElements], kCGNullWindowID) as! [[String: Any]]
    for w in list where (w["kCGWindowOwnerName"] as? String ?? "").hasPrefix("SashFixture") && w["kCGWindowLayer"] as? Int == 0 {
        let b = w["kCGWindowBounds"] as! [String: Double]
        print(w["kCGWindowNumber"]!, b["X"]!, b["Y"]!, b["Width"]!, b["Height"]!, (w["kCGWindowIsOnscreen"] as? Bool ?? false) ? 1 : 0)
    }
}
/// Follows the test windows for a while: one line for every change of place or width, with its time in milliseconds on the system clock.
func watch(_ seconds: Double) {
    let list = CGWindowListCopyWindowInfo([.optionAll, .excludeDesktopElements], kCGNullWindowID) as! [[String: Any]]
    let ids = list.filter { ($0["kCGWindowOwnerName"] as? String ?? "").hasPrefix("SashFixture") && $0["kCGWindowLayer"] as? Int == 0 }.map { $0["kCGWindowNumber"] as! CGWindowID }
    var raw = ids.map { UnsafeRawPointer(bitPattern: UInt($0)) }
    let array = CFArrayCreate(nil, &raw, raw.count, nil)!
    var last: [CGWindowID: (Double, Double)] = [:], out = ""
    let start = CACurrentMediaTime()
    while CACurrentMediaTime() - start < seconds {
        for w in CGWindowListCreateDescriptionFromArray(array) as? [[String: Any]] ?? [] {
            let id = w["kCGWindowNumber"] as! CGWindowID, b = w["kCGWindowBounds"] as! [String: Double], now = (b["X"]!, b["Width"]!)
            if let l = last[id], l == now { continue }
            last[id] = now; out += String(format: "%.1f %d %.0f %.0f\n", CACurrentMediaTime() * 1000, id, now.0, now.1)
        }
        usleep(3000)
    }
    print(out, terminator: "")
}
