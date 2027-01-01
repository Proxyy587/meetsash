import Foundation

public enum ColumnWidth: Equatable, Codable, Sendable {
    case ratio(Double)
    case points(Double)
}

public struct Column: Equatable, Codable, Sendable {
    public var windows: [WindowID]
    public var weights: [Double]
    public var active: Int = 0
    public var width: ColumnWidth
    /// The width to go back to when full width is toggled off.
    public var restoreWidth: ColumnWidth?
    public var tabbed = false

    public init(_ window: WindowID, width: ColumnWidth) {
        windows = [window]; weights = [1]; self.width = width
    }
    public var activeWindow: WindowID { windows[min(max(active, 0), windows.count - 1)] }

    /// Leaves a window out. The column may end up empty.
    public mutating func drop(_ id: WindowID) { remove(id) }

    mutating func insert(_ id: WindowID, at i: Int) {
        let average = weights.isEmpty ? 1 : weights.reduce(0, +) / Double(weights.count)
        windows.insert(id, at: i); weights.insert(average, at: i)
    }
    mutating func remove(_ id: WindowID) {
        guard let i = windows.firstIndex(of: id) else { return }
        windows.remove(at: i); weights.remove(at: i)
        if active > i || active >= windows.count { active = max(0, active - 1) }
        if windows.count < 2 { tabbed = false }
    }
}

public enum GridShape: String, CaseIterable, Codable, Sendable {
    case two = "2", three = "3", leftStack = "2+1", rightStack = "1+2", four = "4", five = "5", six = "6"

    public var slots: Int {
        switch self {
        case .two: 2
        case .three, .leftStack, .rightStack: 3
        case .four: 4
        case .five: 5
        case .six: 6
        }
    }

    /// Cells in unit space (0...1), in the order windows fill them.
    public var cells: [Rect] {
        func row(_ n: Int, y: Double, h: Double) -> [Rect] {
            (0..<n).map { Rect(Double($0) / Double(n), y, 1 / Double(n), h) }
        }
        switch self {
        case .two: return row(2, y: 0, h: 1)
        case .three: return row(3, y: 0, h: 1)
        case .leftStack: return [Rect(0, 0, 0.5, 0.5), Rect(0, 0.5, 0.5, 0.5), Rect(0.5, 0, 0.5, 1)]
        case .rightStack: return [Rect(0, 0, 0.5, 1), Rect(0.5, 0, 0.5, 0.5), Rect(0.5, 0.5, 0.5, 0.5)]
        case .four: return row(2, y: 0, h: 0.5) + row(2, y: 0.5, h: 0.5)
        case .five: return row(3, y: 0, h: 0.5) + row(2, y: 0.5, h: 0.5)
        case .six: return row(3, y: 0, h: 0.5) + row(3, y: 0.5, h: 0.5)
        }
    }

    public var summary: String {
        switch self {
        case .two: "Two windows side by side."
        case .three: "Three windows in a row."
        case .leftStack: "Two stacked on the left, one tall on the right."
        case .rightStack: "One tall on the left, two stacked on the right."
        case .four: "Four windows, two by two."
        case .five: "Five windows, three over two."
        case .six: "Six windows, two rows of three."
        }
    }
}

/// One horizontal row of columns: the model for a single display and Space.
/// It knows nothing about real windows. Mutate it, then ask for `frames`.
public struct Strip: Sendable {
    public private(set) var columns: [Column] = []
    public private(set) var focus = 0
    public private(set) var grid: GridShape?
    public private(set) var gridWindows: [WindowID] = []
    /// Left edge of the viewport in content coordinates.
    public var scroll = 0.0
    /// Usable screen area (menu bar and Dock removed).
    public var area: Rect
    public var options: LayoutOptions
    /// Smallest sizes apps have insisted on, learned at runtime.
    public private(set) var minWidths: [WindowID: Double] = [:]

    public init(area: Rect, options: LayoutOptions) { self.area = area; self.options = options }

    // MARK: Queries

    public var isEmpty: Bool { columns.isEmpty }
    public var windows: [WindowID] { columns.flatMap(\.windows) }
    public var focusedColumn: Column? { columns.indices.contains(focus) ? columns[focus] : nil }
    public var focusedWindow: WindowID? {
        focusedColumn?.activeWindow
    }
    public func contains(_ id: WindowID) -> Bool { columns.contains { $0.windows.contains(id) } }
    public func columnIndex(of id: WindowID) -> Int? { columns.firstIndex { $0.windows.contains(id) } }

    var usableWidth: Double { max(100, area.w - 2 * options.gapOuter) }
    var usableHeight: Double { max(100, area.h - 2 * options.gapOuter) }

    public func points(forRatio r: Double) -> Double {
        ((usableWidth + options.gapInner) * r - options.gapInner).rounded(.down)
    }

    public func width(of c: Column) -> Double {
        let raw: Double = switch c.width {
        case .ratio(let r): points(forRatio: r)
        case .points(let p): p
        }
        let floor = c.windows.compactMap { minWidths[$0] }.max() ?? 0
        return min(max(raw, floor, 80), usableWidth)
    }

    public func ratio(of c: Column) -> Double {
        if case .ratio(let r) = c.width { return r }
        return (width(of: c) + options.gapInner) / (usableWidth + options.gapInner)
    }

    /// Left edge of each column in content coordinates.
    public func offsets() -> [Double] {
        var x = 0.0
        return columns.map { c in defer { x += width(of: c) + options.gapInner }; return x }
    }

    public var contentWidth: Double {
        columns.isEmpty ? 0 : columns.reduce(0) { $0 + width(of: $1) + options.gapInner } - options.gapInner
    }

    // MARK: Scrolling

    /// Scroll limits. With centring on, end columns may travel to the middle.
    public func scrollBounds() -> ClosedRange<Double> {
        let content = contentWidth
        if content <= usableWidth {
            let s = options.centerWhenFits ? -((usableWidth - content) / 2).rounded(.down) : 0
            return s...s
        }
        if options.center == .always, let f = columns.first, let l = columns.last {
            let lo = -(usableWidth - width(of: f)) / 2
            let hi = content - width(of: l) - (usableWidth - width(of: l)) / 2
            return min(lo, hi)...max(lo, hi)
        }
        return 0...(content - usableWidth)
    }

    func clamp(_ s: Double) -> Double {
        let b = scrollBounds()
        return min(max(s, b.lowerBound), b.upperBound).rounded()
    }

    /// Where the viewport should rest so column `i` is comfortable to use.
    public func restingScroll(for i: Int, from current: Double, previous: Int? = nil) -> Double {
        guard columns.indices.contains(i) else { return clamp(current) }
        let x = offsets(), w = width(of: columns[i]), view = usableWidth
        let centered = x[i] - (view - w) / 2
        switch options.center {
        case .always: return clamp(centered)
        case .onOverflow:
            // Centre only when the column we came from cannot share the screen with this one.
            if let p = previous, p != i, columns.indices.contains(p) {
                let lo = min(x[i], x[p]), hi = max(x[i] + w, x[p] + width(of: columns[p]))
                if hi - lo > view && !(x[i] >= current - 0.5 && x[i] + w <= current + view + 0.5) { return clamp(centered) }
            }
        case .never: break
        }
        if x[i] < current { return clamp(x[i]) }
        if x[i] + w > current + view { return clamp(x[i] + w - view) }
        return clamp(current)
    }

    public mutating func reveal(previous: Int? = nil) {
        scroll = restingScroll(for: focus, from: scroll, previous: previous)
    }

    public mutating func centerFocused() {
        leaveGrid()
        guard let c = focusedColumn else { return }
        scroll = (offsets()[focus] - (usableWidth - width(of: c)) / 2).rounded()
    }

    /// Finishes a swipe: picks the nearest tidy resting place and focuses the column that landed.
    public mutating func land(at projected: Double) {
        guard !columns.isEmpty else { return }
        let x = offsets(), view = usableWidth
        var candidates: [Double] = []
        for i in columns.indices {
            let w = width(of: columns[i])
            if options.center == .always { candidates.append(clamp(x[i] - (view - w) / 2)) } else {
                candidates.append(clamp(x[i])); candidates.append(clamp(x[i] + w - view))
            }
        }
        let goal = clamp(projected)
        scroll = candidates.min { abs($0 - goal) < abs($1 - goal) } ?? goal
        func visible(_ i: Int) -> Bool { x[i] >= scroll - 1 && x[i] + width(of: columns[i]) <= scroll + view + 1 }
        if visible(focus) && options.center != .always { return }
        let mid = scroll + view / 2
        let landed = columns.indices.min { a, b in
            let (va, vb) = (visible(a), visible(b))
            if va != vb { return va }
            if options.center == .always {
                return abs(x[a] + width(of: columns[a]) / 2 - mid) < abs(x[b] + width(of: columns[b]) / 2 - mid)
            }
            return abs(a - focus) < abs(b - focus)
        }
        if let landed { focus = landed }
    }

    // MARK: Adding and removing

    /// Adds a window in a new column right of the focused one. Other columns keep their size.
    public mutating func insert(_ id: WindowID, width: Double, focusIt: Bool = true) {
        guard !contains(id) else { return }
        let w: ColumnWidth = options.defaultWidth > 0 ? .ratio(options.defaultWidth) : .points(min(max(width, 80), usableWidth))
        insertColumn(Column(id, width: w), at: columns.isEmpty ? 0 : focus + 1, focusIt: focusIt)
        admit(id)
    }

    public mutating func insertColumn(_ c: Column, at index: Int, focusIt: Bool = true) {
        let i = min(max(index, 0), columns.count), previous = focus
        columns.insert(c, at: i)
        if focusIt || columns.count == 1 { focus = i } else if i <= focus { focus += 1 }
        reveal(previous: focusIt ? previous : nil)
    }

    public mutating func remove(_ id: WindowID) {
        guard let i = columnIndex(of: id) else { return }
        gridWindows.removeAll { $0 == id }
        minWidths[id] = nil
        columns[i].remove(id)
        if columns[i].windows.isEmpty {
            columns.remove(at: i)
            if focus > i || focus >= columns.count { focus = max(0, focus - 1) }
        }
        if grid != nil && gridWindows.isEmpty { grid = nil }
        reveal()
    }

    /// Swaps an ID in place. Used for native macOS tabs, which are separate windows sharing one frame.
    public mutating func replace(_ old: WindowID, with new: WindowID) {
        guard let i = columnIndex(of: old), !contains(new), let r = columns[i].windows.firstIndex(of: old) else { return }
        columns[i].windows[r] = new
        if let g = gridWindows.firstIndex(of: old) { gridWindows[g] = new }
        minWidths[new] = minWidths.removeValue(forKey: old)
    }

    /// Rebuilds the row from a saved session, keeping only windows that still exist.
    public mutating func restore(_ saved: [Column], focus savedFocus: WindowID?) {
        let alive = Set(windows)
        var rebuilt: [Column] = [], placed = Set<WindowID>()
        for var c in saved {
            for w in c.windows where !alive.contains(w) || placed.contains(w) { c.remove(w) }
            guard !c.windows.isEmpty else { continue }
            placed.formUnion(c.windows); rebuilt.append(c)
        }
        for c in columns where !c.windows.contains(where: placed.contains) { rebuilt.append(c) }
        guard Set(rebuilt.flatMap(\.windows)) == alive else { return }
        columns = rebuilt; focus = min(focus, max(0, columns.count - 1))
        if let f = savedFocus { setFocus(f) }
        reveal()
    }

    /// Moves a window that joined late to where it would have been: next to its neighbours in the `saved` row, or in
    /// left-to-right order of where windows started. Focus stays on the window that had it.
    public mutating func settleIn(_ id: WindowID, saved: [Column], startX: (WindowID) -> Double) {
        guard let from = columnIndex(of: id), columns.count > 1 else { return }
        let kept = focusedWindow
        var column = columns.remove(at: from)
        let others = columns
        var at: Int?
        if let i = saved.firstIndex(where: { $0.windows.contains(id) }) {
            func place(_ c: Column) -> Int? { others.firstIndex { $0.windows.contains(where: c.windows.contains) } }
            if saved[i].windows.count == 1, column.windows.count == 1 { column.width = saved[i].width }
            at = saved[..<i].reversed().compactMap(place).first.map { $0 + 1 } ?? saved[(i + 1)...].compactMap(place).first
        }
        if at == nil {
            let x = startX(id)
            at = columns.firstIndex { ($0.windows.map(startX).min() ?? 0) > x } ?? columns.count
        }
        columns.insert(column, at: at ?? columns.count)
        focus = kept.flatMap(columnIndex(of:)) ?? min(focus, columns.count - 1)
        reveal()
    }

    // MARK: Focus

    @discardableResult
    public mutating func setFocus(_ id: WindowID) -> Bool {
        guard let i = columnIndex(of: id), let r = columns[i].windows.firstIndex(of: id) else { return false }
        let previous = focus
        focus = i; columns[i].active = r
        if grid != nil && !gridWindows.contains(id) { leaveGrid() }
        reveal(previous: previous)
        return true
    }

    @discardableResult
    public mutating func focusColumn(_ i: Int) -> Bool {
        if grid != nil {
            guard gridWindows.indices.contains(i) else { return false }
            return setFocus(gridWindows[i])
        }
        guard columns.indices.contains(i), i != focus else { return false }
        let previous = focus
        focus = i
        reveal(previous: previous)
        return true
    }

    @discardableResult
    public mutating func moveFocus(_ d: Direction) -> Bool {
        if grid != nil {
            guard let next = gridNeighbour(d) else { return false }
            return setFocus(next)
        }
        switch d {
        case .west: return focusColumn(focus - 1)
        case .east: return focusColumn(focus + 1)
        case .north, .south:
            guard columns.indices.contains(focus) else { return false }
            let r = columns[focus].active + (d == .south ? 1 : -1)
            guard columns[focus].windows.indices.contains(r) else { return false }
            columns[focus].active = r
            return true
        }
    }

    func gridNeighbour(_ d: Direction) -> WindowID? {
        guard let g = grid, let f = focusedWindow, let i = gridWindows.firstIndex(of: f) else { return nil }
        let cells = g.cells, from = cells[i]
        return gridWindows.indices.filter { j in
            let c = cells[j]
            switch d {
            case .west: return c.maxX <= from.x + 0.01 && c.y < from.maxY - 0.01 && from.y < c.maxY - 0.01
            case .east: return c.x >= from.maxX - 0.01 && c.y < from.maxY - 0.01 && from.y < c.maxY - 0.01
            case .north: return c.maxY <= from.y + 0.01 && c.x < from.maxX - 0.01 && from.x < c.maxX - 0.01
            case .south: return c.y >= from.maxY - 0.01 && c.x < from.maxX - 0.01 && from.x < c.maxX - 0.01
            }
        }.min { a, b in
            func distance(_ r: Rect) -> Double { hypot(r.midX - from.midX, r.midY - from.midY) }
            return distance(cells[a]) < distance(cells[b])
        }.map { gridWindows[$0] }
    }

    // MARK: Rearranging

    /// Trades places with the neighbour. Sideways moves the whole column, up and down moves inside a stack.
    @discardableResult
    public mutating func swap(_ d: Direction) -> Bool {
        if grid != nil {
            guard let other = gridNeighbour(d), let f = focusedWindow,
                  let a = gridWindows.firstIndex(of: f), let b = gridWindows.firstIndex(of: other) else { return false }
            gridWindows.swapAt(a, b)
            return true
        }
        guard columns.indices.contains(focus) else { return false }
        switch d {
        case .west, .east:
            let j = focus + (d == .east ? 1 : -1)
            guard columns.indices.contains(j) else { return false }
            columns.swapAt(focus, j)
            let previous = focus
            focus = j
            reveal(previous: previous)
        case .north, .south:
            let r = columns[focus].active, j = r + (d == .south ? 1 : -1)
            guard columns[focus].windows.indices.contains(j) else { return false }
            columns[focus].windows.swapAt(r, j); columns[focus].weights.swapAt(r, j)
            columns[focus].active = j
        }
        return true
    }

    /// What letting go of a dragged window does.
    public enum Drop: Equatable, Sendable {
        /// Between two columns. The number counts columns to its left, leaving out one that holds only the dragged window.
        case column(Int)
        case below(WindowID), above(WindowID)
        case tabs(WindowID)
        /// Trades places inside a layout.
        case swap(WindowID)
    }

    /// Where a window dragged to this point of the screen would go. Nil means back where it came from.
    /// Along the top of a column and near its sides it goes beside it, so dragging straight across reorders the row.
    /// Over the middle the two share one place as tabs, and over the lower part it is stacked underneath.
    public func drop(for id: WindowID, x px: Double, y py: Double) -> Drop? {
        let slots = slots()
        if grid != nil {
            guard let over = gridWindows.first(where: { slots[$0]?.rect.contains(px, py) == true }), over != id, gridWindows.contains(id) else { return nil }
            return .swap(over)
        }
        let x = px - area.x - options.gapOuter + scroll, xs = offsets()
        if let own = slots[id]?.rect(atScroll: scroll), own.contains(px, py) { return nil }
        for (i, c) in columns.enumerated() where c.windows != [id] {
            let w = width(of: c), part = (x - xs[i]) / w
            guard part > 0.25, part < 0.75, w > 0 else { continue }
            if c.tabbed {
                let r = slots[c.activeWindow]!.rect
                if py > r.y + r.h * 0.22, !c.windows.contains(id) { return .tabs(c.activeWindow) }
                break
            }
            guard let r = c.windows.firstIndex(where: { slots[$0].map { py < $0.rect.maxY + options.gapInner } ?? false }) else { break }
            let over = c.windows[r], box = slots[over]!.rect, down = (py - box.y) / box.h
            if over == id { return nil }
            if down > 0.68 { return c.windows.indices.contains(r + 1) && c.windows[r + 1] == id ? nil : .below(over) }
            if down > 0.22 { return .tabs(over) }
            if r > 0 { return c.windows[r - 1] == id ? nil : .above(over) }
            break
        }
        var to = 0, alone: Int?
        for (i, c) in columns.enumerated() {
            if c.windows == [id] { alone = i } else if x > xs[i] + width(of: c) / 2 { to += 1 }
        }
        return alone == to ? nil : .column(to)
    }

    public mutating func drop(_ id: WindowID, at place: Drop) {
        if case .swap(let other) = place {
            guard let a = gridWindows.firstIndex(of: id), let b = gridWindows.firstIndex(of: other) else { return }
            gridWindows.swapAt(a, b)
            _ = setFocus(id)
            return
        }
        leaveGrid()
        guard let from = columnIndex(of: id) else { return }
        let old = columns[from]
        /// Takes the window out, with its column if nobody else is in it.
        func lift() { columns[from].remove(id); if columns[from].windows.isEmpty { columns.remove(at: from) } }
        switch place {
        case .column(let i):
            lift()
            let alone = old.windows == [id]
            focus = min(max(i, 0), columns.count)
            columns.insert(alone ? old : Column(id, width: old.width), at: focus)
        case .below(let other), .above(let other), .tabs(let other):
            guard other != id, contains(other) else { return }
            lift()
            guard let c = columnIndex(of: other), let r = columns[c].windows.firstIndex(of: other) else { return }
            var at = r + 1
            if case .above = place { at = r }
            columns[c].insert(id, at: at)
            columns[c].active = at
            if case .tabs = place { columns[c].tabbed = true }
            focus = c
        case .swap: break
        }
        reveal()
    }

    /// The part of the screen to light up for a drop.
    public func marker(for place: Drop, moving id: WindowID) -> Rect? {
        let slots = slots()
        func box(_ w: WindowID) -> Rect? { slots[w]?.rect(atScroll: scroll) }
        switch place {
        case .swap(let w): return box(w)
        case .tabs(let w): return box(w)
        case .below(let w): return box(w).map { Rect($0.x, $0.midY, $0.w, $0.h / 2) }
        case .above(let w): return box(w).map { Rect($0.x, $0.y, $0.w, $0.h / 2) }
        case .column(let i):
            let xs = offsets(), left = area.x + options.gapOuter - scroll
            let others = columns.indices.filter { columns[$0].windows != [id] }
            let x: Double
            if others.indices.contains(i) { x = left + xs[others[i]] - options.gapInner / 2 }
            else if let last = others.last { x = left + xs[last] + width(of: columns[last]) + options.gapInner / 2 }
            else { return Rect(area.x + options.gapOuter, area.y + options.gapOuter, usableWidth, usableHeight) }
            return Rect(min(max(x - 3, area.x + 1), area.maxX - 7), area.y + options.gapOuter, 6, usableHeight)
        }
    }

    /// Stacks the focused column into the one on its left (or right, when there is nothing on the left).
    @discardableResult
    public mutating func stack() -> Bool {
        leaveGrid()
        guard columns.count > 1, let f = focusedWindow else { return false }
        let target = focus > 0 ? focus - 1 : 1
        columns[focus].remove(f)
        columns[target].insert(f, at: columns[target].windows.count)
        columns[target].active = columns[target].windows.count - 1
        if columns[focus].windows.isEmpty {
            columns.remove(at: focus)
            focus = target > focus ? target - 1 : target
        } else { focus = target }
        reveal()
        return true
    }

    /// Pops the focused window out of its stack into its own column.
    @discardableResult
    public mutating func unstack() -> Bool {
        leaveGrid()
        guard let c = focusedColumn, c.windows.count > 1 else { return false }
        let f = c.activeWindow
        columns[focus].remove(f)
        insertColumn(Column(f, width: c.width), at: focus + 1)
        return true
    }

    @discardableResult
    public mutating func toggleTabs() -> Bool {
        leaveGrid()
        guard let c = focusedColumn, c.windows.count > 1 else { return false }
        columns[focus].tabbed.toggle()
        return true
    }

    public mutating func equalizeStack() {
        guard columns.indices.contains(focus) else { return }
        columns[focus].weights = columns[focus].weights.map { _ in 1 }
    }

    // MARK: Widths

    public mutating func setWidth(_ w: ColumnWidth) {
        leaveGrid()
        guard columns.indices.contains(focus) else { return }
        forgetMinimums(focus)
        columns[focus].width = w; columns[focus].restoreWidth = nil
        reveal()
    }

    /// A new width gets a fresh chance: terminals round to whole cells, so an old minimum may be too large now.
    private mutating func forgetMinimums(_ i: Int) { for w in columns[i].windows { minWidths[w] = nil } }

    /// Steps to the next wider preset, wrapping back to the narrowest.
    public mutating func cycleWidth(backwards: Bool = false) {
        guard let c = focusedColumn, !options.presets.isEmpty else { return }
        let p = options.presets.sorted(), now = ratio(of: c)
        let next = backwards ? (p.last { $0 < now - 0.01 } ?? p.last!) : (p.first { $0 > now + 0.01 } ?? p.first!)
        setWidth(.ratio(next))
    }

    public mutating func toggleFullWidth() {
        leaveGrid()
        guard let c = focusedColumn else { return }
        forgetMinimums(focus)
        if let back = c.restoreWidth {
            columns[focus].width = back; columns[focus].restoreWidth = nil
        } else {
            columns[focus].restoreWidth = c.width; columns[focus].width = .ratio(1)
        }
        reveal()
    }

    public mutating func matchWidths() {
        leaveGrid()
        guard let w = focusedColumn?.width else { return }
        for i in columns.indices { forgetMinimums(i); columns[i].width = w; columns[i].restoreWidth = nil }
        reveal()
    }

    /// Takes over a size the user dragged by hand.
    public mutating func adopt(_ id: WindowID, width: Double, height: Double) {
        guard grid == nil, let i = columnIndex(of: id), let r = columns[i].windows.firstIndex(of: id) else { return }
        minWidths[id] = nil
        if abs(width - self.width(of: columns[i])) > 2 {
            columns[i].width = .points(min(width, usableWidth)); columns[i].restoreWidth = nil
        }
        let n = columns[i].windows.count
        if n > 1 && !columns[i].tabbed {
            let total = usableHeight - options.gapInner * Double(n - 1)
            let share = min(max(height / total, 0.08), 1 - 0.08 * Double(n - 1))
            let others = columns[i].weights.enumerated().filter { $0.offset != r }.reduce(0) { $0 + $1.element }
            for k in columns[i].weights.indices {
                columns[i].weights[k] = k == r ? share : columns[i].weights[k] / max(others, 0.001) * (1 - share)
            }
        }
        reveal()
    }

    /// Records that an app refused to go narrower than `width`. Returns true when the layout changed.
    @discardableResult
    public mutating func learnMinimum(_ id: WindowID, width: Double) -> Bool {
        guard contains(id), abs((minWidths[id] ?? 0) - width) > 1 else { return false }
        minWidths[id] = min(width, usableWidth)
        reveal()
        return true
    }

    // MARK: Grids

    /// Lays out the windows around the focused one. The row underneath keeps its order and widths.
    public mutating func applyGrid(_ g: GridShape) {
        let all = windows
        guard !all.isEmpty else { return }
        var start = 0
        let x = offsets()
        if let firstVisible = columns.indices.first(where: { x[$0] >= scroll - 1 }) {
            start = columns[..<firstVisible].reduce(0) { $0 + $1.windows.count }
        }
        let f = focusedWindow.flatMap { all.firstIndex(of: $0) } ?? 0
        start = min(start, max(0, all.count - g.slots), f)
        if f >= start + g.slots { start = f - g.slots + 1 }
        grid = g
        gridWindows = Array(all[start..<min(all.count, start + g.slots)])
    }

    /// A layout with one window in a cell of your choice. The others fill in around it.
    public mutating func applyGrid(_ g: GridShape, placing id: WindowID, in cell: Int) {
        guard contains(id) else { return }
        // Already in this layout: only the two of them trade places.
        if grid != g || !gridWindows.contains(id) { leaveGrid(); _ = setFocus(id); applyGrid(g) } else { _ = setFocus(id) }
        if let i = gridWindows.firstIndex(of: id) { gridWindows.swapAt(i, min(max(cell, 0), gridWindows.count - 1)) }
    }

    /// Lets a window that just joined the row into the layout on top of it, or puts the layout away when that is full.
    public mutating func admit(_ id: WindowID) {
        guard let g = grid, contains(id), !gridWindows.contains(id) else { return }
        if gridWindows.count < g.slots { gridWindows.append(id) } else { leaveGrid() }
    }

    public mutating func leaveGrid() {
        guard grid != nil else { return }
        grid = nil; gridWindows = []
        reveal()
    }

    // MARK: Frames

    /// A window's place in the row before scrolling. Computed once per change, then reused on every animation tick.
    public struct Slot: Equatable, Sendable {
        /// Screen coordinates with the viewport at zero.
        public var rect: Rect
        /// Grid windows stay put while the row scrolls.
        public var scrolls: Bool
        /// Out of view on purpose, because a grid is covering the row.
        public var hidden: Bool

        public func rect(atScroll s: Double) -> Rect {
            scrolls ? Rect(rect.x - s, rect.y, rect.w, rect.h) : rect
        }
    }

    public struct Placement: Equatable, Sendable {
        public var frame: Rect
        /// False when only a sliver is left on screen.
        public var visible: Bool
    }

    public func slots() -> [WindowID: Slot] {
        var out: [WindowID: Slot] = [:]
        let top = area.y + options.gapOuter
        let xs = offsets()

        for (i, c) in columns.enumerated() {
            let w = width(of: c), x = area.x + options.gapOuter + xs[i]
            let n = c.windows.count
            let total = c.weights.reduce(0, +)
            let free = usableHeight - options.gapInner * Double(n - 1)
            var y = top
            for (r, id) in c.windows.enumerated() {
                let frame: Rect
                if c.tabbed {
                    frame = Rect(x, top + options.tabBarHeight, w, usableHeight - options.tabBarHeight)
                } else {
                    let h = r == n - 1 ? top + usableHeight - y : (free * c.weights[r] / total).rounded()
                    frame = Rect(x, y, w, h)
                    y += h + options.gapInner
                }
                out[id] = Slot(rect: frame, scrolls: true, hidden: grid != nil)
            }
        }

        if let g = grid {
            let cells = g.cells, gap = options.gapInner
            for (id, c) in zip(gridWindows, cells) {
                let x0 = ((usableWidth + gap) * c.x).rounded(), x1 = ((usableWidth + gap) * c.maxX).rounded()
                let y0 = ((usableHeight + gap) * c.y).rounded(), y1 = ((usableHeight + gap) * c.maxY).rounded()
                out[id] = Slot(rect: Rect(area.x + options.gapOuter + x0, top + y0, x1 - x0 - gap, y1 - y0 - gap), scrolls: false, hidden: false)
            }
        }
        return out
    }

    /// Turns a wanted position into one macOS will accept. `neighbours` are the full frames of the other displays.
    public func place(_ raw: Rect, hidden: Bool, display: Rect, neighbours: [Rect]) -> Placement {
        hidden ? hide(raw, screen: display, neighbours: neighbours) : park(raw, screen: display, neighbours: neighbours)
    }

    /// Final frame for every window with the viewport at `scroll`.
    public func frames(scroll s: Double? = nil, display: Rect? = nil, neighbours: [Rect] = []) -> [WindowID: Placement] {
        slots().mapValues { place($0.rect(atScroll: s ?? scroll), hidden: $0.hidden, display: display ?? area, neighbours: neighbours) }
    }

    /// Keeps a sliver of off-screen windows on their own display: macOS refuses fully hidden windows,
    /// and hands a window to whichever display holds most of it.
    func park(_ f: Rect, screen: Rect, neighbours: [Rect]) -> Placement {
        let sliver = options.sliver
        let onLeft = f.maxX <= screen.x + sliver, onRight = f.x >= screen.maxX - sliver
        let spillsLeft = f.x < screen.x, spillsRight = f.maxX > screen.maxX
        if !spillsLeft && !spillsRight { return Placement(frame: f, visible: true) }
        let edge = spillsLeft && (onLeft || !spillsRight)
        let parked = Rect(edge ? screen.x + sliver - f.w : screen.maxX - sliver, f.y, f.w, f.h)
        // A window peeking over an edge another display shares would show up there, so it is parked too.
        let shared = neighbours.contains { $0.intersects(f) }
        if !onLeft && !onRight && !shared { return Placement(frame: f, visible: true) }
        if !neighbours.contains(where: { $0.intersects(parked) }) { return Placement(frame: parked, visible: false) }
        return hide(f, screen: screen, neighbours: neighbours)
    }

    /// Finds an edge or corner of `screen` where a hidden window touches no other display.
    func hide(_ f: Rect, screen: Rect, neighbours: [Rect]) -> Placement {
        let s = options.sliver
        let options = [
            Rect(screen.maxX - s, f.y, f.w, f.h), Rect(screen.x + s - f.w, f.y, f.w, f.h),
            Rect(screen.maxX - s, screen.maxY - s, f.w, f.h), Rect(screen.x + s - f.w, screen.maxY - s, f.w, f.h),
            Rect(max(screen.x, min(f.x, screen.maxX - f.w)), screen.maxY - s, f.w, f.h),
        ]
        func overlap(_ r: Rect) -> Double {
            neighbours.reduce(0) { $0 + max(0, min(r.maxX, $1.maxX) - max(r.x, $1.x)) * max(0, min(r.maxY, $1.maxY) - max(r.y, $1.y)) }
        }
        let pick = options.min { overlap($0) < overlap($1) }!
        return Placement(frame: pick, visible: false)
    }
}
