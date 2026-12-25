import Foundation
import SashCore

/// Answers `sashctl` over a Unix socket that only this user can open.
final class ControlServer {
    /// Main thread. Commands that arrive before this is set wait for it.
    var handle: (([String]) -> String)? {
        didSet { if handle != nil { let early = held; held = []; early.forEach { answer($0.0, $0.1) } } }
    }
    private var held: [([String], Int32)] = []
    private var source: DispatchSourceRead?
    private let path = Session.folder.appendingPathComponent("control.sock").path

    func start() {
        let fd = socket(AF_UNIX, SOCK_STREAM, 0)
        guard fd >= 0 else { return }
        guard var addr = ControlSocket.address(path) else {
            close(fd)
            return complain("the path is longer than macOS allows for a socket")
        }
        unlink(path)
        let ok = withUnsafePointer(to: &addr) { $0.withMemoryRebound(to: sockaddr.self, capacity: 1) { bind(fd, $0, socklen_t(MemoryLayout<sockaddr_un>.size)) } }
        guard ok == 0, chmod(path, 0o600) == 0, listen(fd, 8) == 0 else {
            let why = String(cString: strerror(errno))
            close(fd)
            return complain(why)
        }
        _ = fcntl(fd, F_SETFL, O_NONBLOCK)
        let s = DispatchSource.makeReadSource(fileDescriptor: fd, queue: .global(qos: .userInitiated))
        s.setEventHandler { [weak self] in
            let c = accept(fd, nil, nil)
            guard c >= 0 else { return }
            _ = fcntl(c, F_SETFL, 0)
            var t = timeval(tv_sec: 1, tv_usec: 0), one: Int32 = 1
            setsockopt(c, SOL_SOCKET, SO_RCVTIMEO, &t, socklen_t(MemoryLayout<timeval>.size))
            setsockopt(c, SOL_SOCKET, SO_SNDTIMEO, &t, socklen_t(MemoryLayout<timeval>.size))
            setsockopt(c, SOL_SOCKET, SO_NOSIGPIPE, &one, socklen_t(MemoryLayout<Int32>.size))
            var buffer = [UInt8](repeating: 0, count: 1024)
            let n = read(c, &buffer, buffer.count)
            guard n > 0 else { close(c); return }
            let words = String(decoding: buffer[..<n], as: UTF8.self).split(whereSeparator: \.isWhitespace).map(String.init)
            DispatchQueue.main.async { if let self { self.answer(words, c) } else { close(c) } }
        }
        s.setCancelHandler { close(fd) }
        s.resume()
        source = s
    }

    private func answer(_ words: [String], _ client: Int32) {
        guard let handle else { return held.append((words, client)) }
        let reply = handle(words)
        DispatchQueue.global(qos: .userInitiated).async {
            _ = ControlSocket.writeAll(client, reply)
            close(client)
        }
    }

    private func complain(_ why: String) {
        FileHandle.standardError.write(Data("Sash: sashctl will not work, could not listen at \(path): \(why)\n".utf8))
    }

    func stop() { source?.cancel(); source = nil; unlink(path) }
}
