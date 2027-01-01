import Foundation

/// A row, or one for each display, saved under a name: which apps, in which order, how wide.
public struct Setup: Codable, Equatable, Sendable, Identifiable {
    /// Windows come and go, so a spot remembers the app and the title it had.
    public struct Spot: Codable, Equatable, Sendable {
        public var app: String, name: String, title: String
        public init(app: String, name: String, title: String) { self.app = app; self.name = name; self.title = title }
    }
    public struct Place: Codable, Equatable, Sendable {
        public var spots: [Spot]
        public var weights: [Double]
        public var active: Int
        public var tabbed: Bool
        /// Share of the display's width, so it fits another display too.
        public var ratio: Double
        public init(spots: [Spot], weights: [Double], active: Int, tabbed: Bool, ratio: Double) {
            self.spots = spots; self.weights = weights; self.active = active; self.tabbed = tabbed; self.ratio = ratio
        }
    }
    public struct Row: Codable, Equatable, Sendable {
        /// Displays from left to right, starting at 0.
        public var display: Int
        public var places: [Place]
        public var grid: GridShape?
        public init(display: Int, places: [Place], grid: GridShape?) { self.display = display; self.places = places; self.grid = grid }
    }

    public var name: String
    public var rows: [Row]
    public var id: String { name.lowercased() }

    public static let longestName = 40
    public init?(name: String, rows: [Row]) {
        let n = name.split(whereSeparator: \.isWhitespace).joined(separator: " ")
        let r = rows.filter { !$0.places.isEmpty }
        guard !n.isEmpty, n.count <= Self.longestName, Int(n) == nil, !r.isEmpty else { return nil }
        self.name = n; self.rows = r
    }

    public var spots: [Spot] { rows.flatMap { $0.places.flatMap(\.spots) } }
    /// Every app once, in order.
    public var apps: [String] { spots.reduce(into: []) { if !$0.contains($1.app) { $0.append($1.app) } } }

    public struct Candidate: Sendable {
        public var id: WindowID, app: String, title: String
        public init(id: WindowID, app: String, title: String) { self.id = id; self.app = app; self.title = title }
    }

    /// Finds a window for every spot: first those that still have the same title, then any other of the same app.
    /// Spots without a window are left out.
    public func seat(_ windows: [Candidate]) -> [(row: Row, columns: [Column])] {
        var left = windows, found: [Int: WindowID] = [:]
        let all = spots
        for exact in [true, false] {
            for (i, s) in all.enumerated() where found[i] == nil {
                guard let w = left.firstIndex(where: { $0.app == s.app && (!exact || $0.title == s.title) }) else { continue }
                found[i] = left.remove(at: w).id
            }
        }
        var n = 0
        return rows.map { row in
            (row, row.places.compactMap { p in
                var c: Column?
                for (k, _) in p.spots.enumerated() {
                    defer { n += 1 }
                    guard let id = found[n] else { continue }
                    if c == nil { c = Column(id, width: .ratio(min(max(p.ratio, 0.05), 1))) } else { c!.windows.append(id); c!.weights.append(1) }
                    c!.weights[c!.weights.count - 1] = p.weights.indices.contains(k) && p.weights[k] > 0 ? p.weights[k] : 1
                    if k == p.active { c!.active = c!.windows.count - 1 }
                }
                guard var c else { return nil }
                c.tabbed = p.tabbed && c.windows.count > 1
                return c
            })
        }
    }
}
