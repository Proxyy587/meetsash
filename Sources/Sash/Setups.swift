import AppKit
import SashCore
import SwiftUI

/// Rows you saved, in `setups.json` next to the settings file.
final class Setups: ObservableObject {
    @Published private(set) var list: [Setup] = []
    /// The one being opened, while its apps start.
    @Published private(set) var opening: String?
    @Published private(set) var trouble: String?
    private let url: URL
    private let engine: Engine
    private var timer: Timer?

    init(_ engine: Engine, folder: URL) { self.engine = engine; url = folder.appendingPathComponent("setups.json"); reload() }

    /// Picks up edits made to the file by hand.
    func reload() {
        guard let d = try? Data(contentsOf: url) else { if !list.isEmpty { list = [] }; trouble = nil; return }
        guard let found = try? JSONDecoder().decode([Setup].self, from: d) else { trouble = "Could not read setups.json. Fix it or remove it, and Sash will not touch it until then."; return }
        if found != list { list = found }
        trouble = nil
    }

    /// Never writes over a file it could not read.
    private func write(_ new: [Setup]) -> Bool {
        reload()
        guard trouble == nil else { return false }
        let e = JSONEncoder(); e.outputFormatting = [.prettyPrinted, .sortedKeys]
        do { try e.encode(new).write(to: url, options: .atomic); list = new; return true } catch { trouble = "Could not save: \(error.localizedDescription)"; return false }
    }

    /// Saves the windows on screen. A setup with the same name is replaced.
    @discardableResult
    func save(_ name: String) -> Bool {
        reload()
        guard let s = Setup(name: name, rows: engine.capture()) else { return false }
        var new = list
        if let i = new.firstIndex(where: { $0.id == s.id }) { new[i] = s } else { new.append(s) }
        return write(new)
    }

    @discardableResult
    func delete(_ name: String) -> Bool { reload(); let left = list.filter { $0.id != name.lowercased() }; return left.count < list.count && write(left) }

    func move(_ s: Setup, by d: Int) {
        guard let i = list.firstIndex(where: { $0.id == s.id }), list.indices.contains(i + d) else { return }
        var new = list; new.swapAt(i, i + d); _ = write(new)
    }

    func open(number n: Int) -> Bool { reload(); guard list.indices.contains(n - 1) else { return false }; return open(list[n - 1]) }
    func open(named n: String) -> Bool { reload(); return list.first { $0.id == n.lowercased() }.map(open) ?? false }

    /// Puts the windows that are open in place at once, starts the apps that are missing, and seats each window as it appears.
    @discardableResult
    func open(_ s: Setup) -> Bool {
        cancel()
        if !engine.running { engine.run(.start) }
        guard engine.running else { return false }
        opening = s.name
        var asked = Set<String>(), seated = 0, quiet = 0, looks = 0
        func look() {
            guard engine.isReady else { return }
            let r = engine.arrange(s, ifMoreThan: seated)
            quiet = r.seated > seated ? 0 : quiet + 1
            seated = max(seated, r.seated)
            for a in r.missing where asked.insert(a).inserted {
                guard let u = NSWorkspace.shared.urlForApplication(withBundleIdentifier: a) else { continue }
                let c = NSWorkspace.OpenConfiguration(); c.activates = false; c.addsToRecentItems = false
                NSWorkspace.shared.openApplication(at: u, configuration: c)
            }
            // Slow apps get up to half a minute. Once every app has a window, two quiet seconds are enough.
            if seated == s.spots.count || (r.missing.isEmpty && quiet > 5) || looks > 75 { cancel() }
        }
        look()
        guard opening != nil else { return true }
        timer = Timer.scheduledTimer(withTimeInterval: 0.4, repeats: true) { _ in looks += 1; look() }
        return true
    }

    /// Anything else you do ends the waiting, so windows never jump under your hands.
    func cancel() { timer?.invalidate(); timer = nil; if opening != nil { opening = nil } }
}
