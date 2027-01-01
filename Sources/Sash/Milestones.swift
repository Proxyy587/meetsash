#if DEBUG
import Foundation

/// How long each part of starting up took, counted from when macOS created the process. Read with `sashctl test boot`.
enum Milestones {
    private static var marks: [(String, Double)] = []
    private static let born: Double = {
        var info = kinfo_proc(), size = MemoryLayout<kinfo_proc>.size, name = [CTL_KERN, KERN_PROC, KERN_PROC_PID, getpid()]
        sysctl(&name, 4, &info, &size, nil, 0)
        let t = info.kp_proc.p_starttime
        return Double(t.tv_sec) + Double(t.tv_usec) / 1e6
    }()
    static func mark(_ name: String) { marks.append((name, (Date().timeIntervalSince1970 - born) * 1000)) }
    static var report: String { marks.map { String(format: "%.0f ms  %@\n", $0.1, $0.0) }.joined() }
}
#endif
