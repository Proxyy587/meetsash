import Darwin
import Foundation

/// Socket details shared by the app and `sashctl`.
public enum ControlSocket {
    public static var defaultPath: String {
        let env = ProcessInfo.processInfo.environment
        let base = env["SASH_STATE_DIR"] ?? NSHomeDirectory() + "/Library/Application Support/Sash"
        return base + "/control.sock"
    }

    public static func address(_ path: String) -> sockaddr_un? {
        var a = sockaddr_un()
        a.sun_family = sa_family_t(AF_UNIX)
        let bytes = Array(path.utf8)
        guard bytes.count < MemoryLayout.size(ofValue: a.sun_path) else { return nil }
        withUnsafeMutableBytes(of: &a.sun_path) { $0.copyBytes(from: bytes) }
        return a
    }

    public static func writeAll(_ fd: Int32, _ text: String) -> Bool {
        var data = Array(text.utf8)[...]
        while !data.isEmpty {
            let n = data.withUnsafeBytes { write(fd, $0.baseAddress, $0.count) }
            if n <= 0 { return false }
            data = data.dropFirst(n)
        }
        return true
    }

    /// Sends one command and returns the reply, or nil when Sash is not running.
    public static func send(_ words: [String], path: String = defaultPath) -> String? {
        let fd = socket(AF_UNIX, SOCK_STREAM, 0)
        guard fd >= 0, var a = address(path) else { return nil }
        defer { close(fd) }
        let ok = withUnsafePointer(to: &a) { $0.withMemoryRebound(to: sockaddr.self, capacity: 1) { connect(fd, $0, socklen_t(MemoryLayout<sockaddr_un>.size)) } }
        guard ok == 0, writeAll(fd, words.joined(separator: " ") + "\n") else { return nil }
        var out = Data(), buffer = [UInt8](repeating: 0, count: 16384)
        while true {
            let n = read(fd, &buffer, buffer.count)
            if n <= 0 { break }
            out.append(contentsOf: buffer[..<n])
        }
        return String(decoding: out, as: UTF8.self)
    }
}
