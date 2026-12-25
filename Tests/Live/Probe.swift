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
