import Foundation
import SashCore

/// Owns `~/.config/sash/sash.toml`. Both the Settings window and hand edits go through this file.
final class ConfigStore: ObservableObject {
    @Published private(set) var config = Config()
    @Published private(set) var badLines: [Int] = []
    var onChange: ((_ old: Config, _ new: Config) -> Void)?

    let url: URL
    private var file = TOMLFile("")
    private var watcher: DispatchSourceFileSystemObject?

    init() {
        let env = ProcessInfo.processInfo.environment
        let base = env["SASH_CONFIG_DIR"].map { URL(fileURLWithPath: $0) }
            ?? env["XDG_CONFIG_HOME"].map { URL(fileURLWithPath: $0).appendingPathComponent("sash") }
            ?? FileManager.default.homeDirectoryForCurrentUser.appendingPathComponent(".config/sash")
        url = base.appendingPathComponent("sash.toml")
        try? FileManager.default.createDirectory(at: base, withIntermediateDirectories: true)
        if !FileManager.default.fileExists(atPath: url.path) { try? Config.template.write(to: url, atomically: true, encoding: .utf8) }
        reload()
        watch()
    }

    func set(_ section: String, _ key: String, _ value: TOMLFile.Value?) {
        // Re-read first so a hand edit made a moment ago is not overwritten.
        if let text = try? String(contentsOf: url, encoding: .utf8), text != file.text { file = TOMLFile(text) }
        file.set(section, key, value)
        try? file.text.write(to: url, atomically: true, encoding: .utf8)
        apply()
    }

    private func reload() {
        guard let text = try? String(contentsOf: url, encoding: .utf8) else { return }
        if text == file.text && !text.isEmpty { return }
        file = TOMLFile(text)
        apply()
    }

    private func apply() {
        badLines = file.badLines
        let old = config, new = Config(file)
        guard old != new else { return }
        config = new
        onChange?(old, new)
    }

    /// Editors usually replace the file, which ends a watch on the file itself, so this watches the folder.
    private func watch() {
        let fd = open(url.deletingLastPathComponent().path, O_EVTONLY)
        guard fd >= 0 else { return }
        let s = DispatchSource.makeFileSystemObjectSource(fileDescriptor: fd, eventMask: [.write, .extend], queue: .main)
        s.setEventHandler { [weak self] in DispatchQueue.main.asyncAfter(deadline: .now() + 0.05) { self?.reload() } }
        s.setCancelHandler { close(fd) }
        s.resume()
        watcher = s
    }
}
