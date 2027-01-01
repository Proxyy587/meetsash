import Foundation
import Testing
@testable import SashCore

/// `#expect` cannot wrap calls that mutate, so those go through here.
private func check(_ ok: Bool, at: SourceLocation = #_sourceLocation) { #expect(ok, sourceLocation: at) }

private let area = Rect(0, 30, 1600, 900)
private func strip(_ n: Int, ratio: Double = 0.5, _ edit: (inout LayoutOptions) -> Void = { _ in }) -> Strip {
    var o = LayoutOptions(); edit(&o)
    var s = Strip(area: area, options: o)
    for i in 0..<n { s.insert(WindowID(i + 1), width: 700); s.setWidth(.ratio(ratio)) }
    return s
}

@Suite struct StripTests {
    @Test func openingNeverResizesOthers() {
        var s = strip(3)
        let before = s.columns.map { s.width(of: $0) }
        s.insert(99, width: 1200)
        #expect(s.columns.dropLast().map { s.width(of: $0) } == before)
        #expect(s.focusedWindow == 99)
    }

    @Test func newWindowOpensBesideFocus() {
        var s = strip(3)
        s.setFocus(1)
        s.insert(9, width: 500)
        #expect(s.windows == [1, 9, 2, 3])
    }

    @Test func presetsTileExactly() {
        for (n, r) in [(2, 0.5), (4, 0.25)] {
            let s = strip(n, ratio: r)
            let f = s.frames().values.map(\.frame).sorted { $0.x < $1.x }
            #expect(abs(f.first!.x - 8) <= 2)
            #expect(abs(f.last!.maxX - 1592) <= Double(n))
            for (a, b) in zip(f, f.dropFirst()) { #expect(b.x - a.maxX == 8) }
        }
    }

    @Test func focusAlwaysEndsUpFullyVisible() {
        for mode in CenterMode.allCases {
            var s = strip(7, ratio: 0.4) { $0.center = mode }
            for step in 0..<40 {
                s.moveFocus(step % 9 < 5 ? .west : .east)
                let p = s.frames()[s.focusedWindow!]!
                #expect(p.visible && p.frame.x >= area.x && p.frame.maxX <= area.maxX, "\(mode) step \(step)")
            }
        }
    }

    @Test func offscreenWindowsKeepASliver() {
        let s = strip(8)
        for p in s.frames().values where !p.visible {
            let seen = min(p.frame.maxX, area.maxX) - max(p.frame.x, area.x)
            #expect(seen == 5)
        }
    }

    @Test func parkingNeverTouchesAnotherDisplay() {
        let s = strip(8)
        let sets: [[Rect]] = [
            [Rect(1600, 0, 1600, 930)], [Rect(-1600, 0, 1600, 930)], [Rect(0, 930, 1600, 900)],
            [Rect(1600, 0, 1600, 930), Rect(-1600, 0, 1600, 930)],
        ]
        for neighbours in sets {
            let strays = stride(from: 0.0, through: 4000, by: 137).filter { scroll in
                s.frames(scroll: scroll, display: Rect(0, 0, 1600, 930), neighbours: neighbours).values
                    .contains { p in neighbours.contains { $0.intersects(p.frame) } }
            }
            #expect(strays.isEmpty, "\(neighbours)")
        }
    }

    @Test func stackTabsAndUnstack() {
        var s = strip(3)
        check(s.stack())
        #expect(s.columns.count == 2 && s.columns[1].windows == [2, 3] && s.focusedWindow == 3)
        let f = s.frames()
        #expect(f[3]!.frame.y - f[2]!.frame.maxY == 8 && f[2]!.frame.w == f[3]!.frame.w)
        check(s.moveFocus(.north) && s.focusedWindow == 2)
        check(s.toggleTabs())
        #expect(s.frames()[2]!.frame == s.frames()[3]!.frame)
        check(s.unstack())
        #expect(s.windows == [1, 3, 2] && !s.columns[1].tabbed)
    }

    @Test func stackFromTheFirstColumnGoesRight() {
        var s = strip(2)
        s.setFocus(1)
        check(s.stack())
        #expect(s.columns.count == 1 && s.focusedWindow == 1)
    }

    @Test func widthCycleVisitsEveryPresetAndWraps() {
        var s = strip(1, ratio: 0.25)
        var seen = [s.ratio(of: s.columns[0])]
        for _ in 0..<5 { s.cycleWidth(); seen.append(s.ratio(of: s.columns[0])) }
        #expect(seen == s.options.presets)
        s.cycleWidth()
        #expect(s.ratio(of: s.columns[0]) == 0.25)
        s.cycleWidth(backwards: true)
        #expect(s.ratio(of: s.columns[0]) == 1)
    }

    @Test func fullWidthGoesBack() {
        var s = strip(2, ratio: 1.0 / 3)
        s.toggleFullWidth()
        #expect(s.width(of: s.columns[1]) == 1584)
        s.toggleFullWidth()
        #expect(s.columns[1].width == .ratio(1.0 / 3))
    }

    @Test func gridsFitAndLeaveTheRowAlone() {
        for g in GridShape.allCases {
            var s = strip(8, ratio: 0.6)
            s.setFocus(4)
            let columns = s.columns
            s.applyGrid(g)
            #expect(s.gridWindows.count == g.slots && s.gridWindows.contains(4))
            let shown = s.frames().filter { s.gridWindows.contains($0.key) }.values.map(\.frame)
            for (i, a) in shown.enumerated() {
                #expect(a.x >= 8 && a.maxX <= 1592.5 && a.y >= 38 && a.maxY <= 922.5)
                for b in shown.dropFirst(i + 1) { #expect(!a.intersects(b)) }
            }
            #expect(s.frames().filter { $0.value.visible }.count == g.slots)
            s.leaveGrid()
            #expect(s.columns == columns)
        }
    }

    @Test func gridFocusMovesByPosition() {
        var s = strip(4)
        s.setFocus(1); s.applyGrid(.four)
        check(s.moveFocus(.east) && s.focusedWindow == 2)
        check(s.moveFocus(.south) && s.focusedWindow == 4)
        check(s.moveFocus(.west) && s.focusedWindow == 3)
        check(!s.moveFocus(.west))
        check(s.swap(.north) && s.gridWindows == [3, 2, 1, 4])
    }

    @Test func gridWithTooFewWindows() {
        var s = strip(2)
        s.applyGrid(.six)
        #expect(s.gridWindows == [1, 2])
        s.insert(3, width: 500)
        #expect(s.grid == .six && s.gridWindows == [1, 2, 3])
        s.remove(1); s.remove(2); s.remove(3)
        #expect(s.isEmpty && s.grid == nil && s.focusedWindow == nil)
    }

    @Test func nativeTabSwapKeepsTheSlot() {
        var s = strip(3)
        s.setFocus(2)
        s.replace(2, with: 50)
        #expect(s.windows == [1, 50, 3] && s.focusedWindow == 50)
    }

    @Test func dropReorders() {
        var s = strip(4, ratio: 0.25)
        s.drop(1, at: s.drop(for: 1, x: 1590, y: 500)!)
        #expect(s.windows == [2, 3, 4, 1] && s.focusedWindow == 1)
        s.drop(1, at: s.drop(for: 1, x: 5, y: 500)!)
        #expect(s.windows == [1, 2, 3, 4])
        // Straight across by the title bar reorders, even over the middle of another window.
        let f = s.frames()[3]!.frame
        #expect(s.drop(for: 1, x: f.midX + 9, y: f.y + 12) == .column(2) && s.drop(for: 1, x: f.midX - 9, y: f.y + 12) == .column(1))
        // Back where it came from.
        let own = s.frames()[1]!.frame
        #expect(s.drop(for: 1, x: own.midX, y: own.midY) == nil && s.drop(for: 1, x: own.maxX + 6, y: own.midY) == nil)
    }

    @Test func dropSharesAPlace() {
        var s = strip(4, ratio: 0.25)
        let f = s.frames()[3]!.frame
        #expect(s.drop(for: 1, x: f.midX, y: f.midY) == .tabs(3) && s.marker(for: .tabs(3), moving: 1) == f)
        s.drop(1, at: .tabs(3))
        #expect(s.columns.map(\.windows) == [[2], [3, 1], [4]] && s.columns[1].tabbed && s.focusedWindow == 1)
        // A tab pulled between two columns gets one of its own.
        let g = s.frames()[4]!.frame
        s.drop(1, at: s.drop(for: 1, x: g.maxX - 5, y: g.midY)!)
        #expect(s.columns.map(\.windows) == [[2], [3], [4], [1]] && !s.columns[1].tabbed)
        // Underneath, and then above.
        let h = s.frames()[2]!.frame
        #expect(s.drop(for: 1, x: h.midX, y: h.maxY - 20) == .below(2))
        s.drop(1, at: .below(2))
        #expect(s.columns[0].windows == [2, 1] && !s.columns[0].tabbed)
        s.drop(4, at: .above(1))
        #expect(s.columns.map(\.windows) == [[2, 4, 1], [3]] && s.focusedWindow == 4)
        // Nowhere new: right under the window it is already under.
        let two = s.frames()[2]!.frame
        #expect(s.drop(for: 4, x: two.midX, y: two.maxY - 4) == nil)
    }

    @Test func dropInALayoutTradesPlaces() {
        var s = strip(4)
        s.applyGrid(.four)
        let to = s.frames()[4]!.frame
        #expect(s.drop(for: 1, x: to.midX, y: to.midY) == .swap(4) && s.marker(for: .swap(4), moving: 1) == to)
        s.drop(1, at: .swap(4))
        #expect(s.gridWindows == [4, 2, 3, 1] && s.focusedWindow == 1 && s.windows == [1, 2, 3, 4])
    }

    @Test func layoutsTakeAWindowWhereYouWantIt() {
        for g in GridShape.allCases { for cell in 0..<g.slots { for w in 1...8 as ClosedRange<WindowID> {
            var s = strip(8)
            s.applyGrid(g, placing: w, in: cell)
            #expect(s.grid == g && s.gridWindows.count == g.slots && s.gridWindows[cell] == w && s.focusedWindow == w)
        } } }
        var s = strip(2); s.applyGrid(.six, placing: 1, in: 5)
        #expect(s.gridWindows == [2, 1])
        // A window from another display joins the layout, or ends it when there is no room.
        s.insertColumn(Column(9, width: .ratio(0.5)), at: 2); s.admit(9)
        #expect(s.gridWindows == [2, 1, 9])
        s.applyGrid(.two); s.insertColumn(Column(10, width: .ratio(0.5)), at: 0); s.admit(10)
        #expect(s.grid == nil && s.focusedWindow == 10)
    }

    @Test func landingRestsOnAColumnEdgeAndFocusesIt() {
        var s = strip(8)
        s.setFocus(1)
        s.land(at: 1300)
        let f = s.frames()[s.focusedWindow!]!
        #expect(f.visible && s.focusedWindow != 1)
        #expect(s.offsets().contains(s.scroll) || s.offsets().contains(s.scroll + 1584 - s.width(of: s.columns[0])))
        s.land(at: 99999)
        #expect(s.focusedWindow == 7 || s.focusedWindow == 8)
    }

    @Test func stubbornAppsWidenTheirColumn() {
        var s = strip(2, ratio: 0.25)
        check(s.learnMinimum(2, width: 640))
        check(!s.learnMinimum(2, width: 640))
        #expect(s.width(of: s.columns[1]) == 640)
        #expect(s.frames()[1]!.frame.maxX < s.frames()[2]!.frame.x)
    }

    @Test func sessionRestoreKeepsOrderAndNewWindows() {
        var s = strip(4)
        let saved = [Column(3, width: .ratio(0.75)), Column(77, width: .ratio(1)), Column(1, width: .points(400))]
        s.restore(saved, focus: 1)
        #expect(s.windows == [3, 1, 2, 4] && s.focusedWindow == 1)
        #expect(s.columns[0].width == .ratio(0.75))
    }

    @Test func lateWindowsTakeTheirPlace() {
        // By saved neighbours: 2 sat between 1 and 3, at three quarters.
        var s = strip(0)
        for id: WindowID in [1, 3, 4] { s.insert(id, width: 500) }
        let saved = [Column(1, width: .ratio(0.5)), Column(2, width: .ratio(0.75)), Column(3, width: .ratio(0.5)), Column(4, width: .ratio(0.5))]
        s.setFocus(4); s.insert(2, width: 500, focusIt: false)
        s.settleIn(2, saved: saved, startX: { _ in 0 })
        #expect(s.windows == [1, 2, 3, 4] && s.focusedWindow == 4 && s.columns[1].width == .ratio(0.75))
        // First in the saved row, with nothing to its left.
        s.insert(9, width: 500, focusIt: false)
        s.settleIn(9, saved: [Column(9, width: .ratio(0.5))] + saved, startX: { _ in 999 })
        #expect(s.windows.first == 9 && s.focusedWindow == 4)
        // Never seen before: by where it was on screen.
        s.insert(7, width: 500, focusIt: false)
        let x: [WindowID: Double] = [9: 0, 1: 100, 2: 200, 3: 300, 4: 400, 7: 250]
        s.settleIn(7, saved: saved, startX: { x[$0]! })
        #expect(s.windows == [9, 1, 2, 7, 3, 4] && s.focusedWindow == 4)
    }

    /// Random commands must never lose, duplicate or invent a window.
    @Test func fuzz() {
        var rng = SystemRandomNumberGenerator()
        for _ in 0..<60 {
            var s = strip(0)
            var alive = Set<WindowID>(), next: WindowID = 1
            for _ in 0..<300 {
                switch Int.random(in: 0..<19, using: &rng) {
                case 0...2: s.insert(next, width: .random(in: 50...3000)); alive.insert(next); next += 1
                case 3: if let w = alive.randomElement() { s.remove(w); alive.remove(w) }
                case 4: s.stack()
                case 5: s.unstack()
                case 6: s.toggleTabs()
                case 7: s.moveFocus(Direction.allCases.randomElement()!)
                case 8: s.swap(Direction.allCases.randomElement()!)
                case 9: s.applyGrid(GridShape.allCases.randomElement()!)
                case 10: s.leaveGrid()
                case 11: s.cycleWidth()
                case 12: s.toggleFullWidth()
                case 13: if let w = alive.randomElement() { if let d = s.drop(for: w, x: .random(in: -100...1700), y: .random(in: -50...1000)) { #expect(s.marker(for: d, moving: w) != nil); s.drop(w, at: d) } }
                case 14: s.land(at: .random(in: -500...9000))
                case 15: if let w = alive.randomElement() { s.adopt(w, width: .random(in: 100...2000), height: .random(in: 50...900)) }
                case 16: if let w = alive.randomElement() { s.setFocus(w) }
                case 17: if let w = alive.randomElement() { s.replace(w, with: next); alive.remove(w); alive.insert(next); next += 1 }
                default: s.focusColumn(.random(in: 0...6))
                }
                #expect(s.windows.count == alive.count && Set(s.windows) == alive)
                #expect(alive.isEmpty == (s.focusedWindow == nil))
                #expect(Set(s.gridWindows).isSubset(of: alive))
                let f = s.frames()
                #expect(f.count == alive.count && f.values.allSatisfy { $0.frame.w > 0 && $0.frame.h > 0 && $0.frame.x.isFinite })
            }
        }
    }
}

@Suite struct SpringTests {
    @Test func settlesWithoutOvershoot() {
        for hz in [30.0, 60, 120] {
            var s = Spring(0); s.target = 1000
            var t = 0.0, peak = 0.0
            while !s.isSettled && t < 2 { s.step(dt: 1 / hz, duration: 0.26); peak = max(peak, s.value); t += 1 / hz }
            #expect(s.value == 1000 && peak <= 1000.5 && t < 0.5)
        }
    }

    @Test func glideStartsAtOnceAndEndsSoftlyOnTime() {
        for hz in [30.0, 60, 120] {
            var s = Spring(0); s.glide(to: 1000)
            var t = 0.0, last = 0.0, biggest = 0.0, early = 0.0
            while !s.isSettled && t < 2 {
                s.step(dt: 1 / hz, duration: 0.3); t += 1 / hz
                if t < 0.0601 { early = s.value }
                #expect(s.value >= last - 1e-6 && s.value <= 1000 + 1e-6)
                biggest = max(biggest, s.value - last); last = s.value
            }
            #expect(s.value == 1000 && t < 0.3 + 1.5 / hz)
            // Well on its way within a fifth of the time, without ever going much faster than twice the average.
            if hz > 30 { #expect(early > 150) }
            #expect(biggest <= 1000 / 0.3 / hz * 2.15)
        }
    }

    @Test func glideChangesItsMindWithoutAJolt() {
        var s = Spring(0); s.glide(to: 1000)
        for _ in 0..<8 { s.step(dt: 1 / 60, duration: 0.3) }
        let before = s.velocity
        s.glide(to: -500)
        s.step(dt: 0.0005, duration: 0.3)
        #expect(abs(s.velocity - before) < abs(before) * 0.1)
        for _ in 0..<40 { s.step(dt: 1 / 60, duration: 0.3) }
        #expect(s.isSettled && s.value == -500)
    }
}

@Suite struct CommandTests {
    @Test func words() {
        #expect(Command(words: ["focus", "east"]) == .focus(.east))
        #expect(Command(words: ["width", "0.5"]) == .width(0.5))
        #expect(Command(words: ["layout", "2+1"]) == .grid(.leftStack))
        #expect(Command(words: ["width", "9"]) == nil)
        #expect(Command(words: ["rm"]) == nil)
        #expect(Command(words: ["focus", "display"]) == .focusDisplay && Command(words: ["tuck"]) == .tuck)
        #expect(Command(words: ["setup", "3"]) == .setup(3) && Command(words: ["setup", "open", "Deep", "Work"]) == .setupNamed("Deep Work"))
        #expect(Command(words: ["setup"]) == nil && Command(words: ["setup", "open"]) == nil)
        #expect(Command(words: []) == nil)
    }
    @Test func urls() {
        #expect(Command(url: URL(string: "sash://focus?direction=east")!) == .focus(.east))
        #expect(Command(url: URL(string: "sash://width?ratio=0.5")!) == .width(0.5))
        #expect(Command(url: URL(string: "sash://layout?name=2+1")!) == .grid(.leftStack))
        #expect(Command(url: URL(string: "sash://jump/2")!) == .jump(2))
        #expect(Command(url: URL(string: "http://focus?direction=east")!) == nil)
    }
    @Test func chords() {
        #expect(Chord("ctrl+alt+right")?.caps == ["⌃", "⌥", "→"])
        #expect(Chord("cmd++")?.key == "+")
        #expect(Chord("hyper+x") == nil && Chord("") == nil && Chord("ctrl+") == nil)
        for a in ShortcutAction.all { for s in ShortcutStyle.allCases { let c = a.defaultChord(s); #expect(Chord(c.text) == c) } }
    }
    @Test func shortcutsReadOutInWords() {
        #expect(Chord("ctrl+alt+left")?.spoken == "Control Option Left Arrow")
        #expect(Chord("cmd+shift+r")?.spoken == "Shift Command R")
        for a in ShortcutAction.all { for s in ShortcutStyle.allCases { #expect(a.defaultChord(s).spoken.count > a.defaultChord(s).caps.count) } }
    }
    @Test func everyActionIsListedOnce() {
        #expect(Set(ShortcutAction.all.map(\.id)).count == ShortcutAction.all.count)
        #expect(ShortcutAction.all.allSatisfy { ["Focus", "Arrange", "Width", "Layouts", "Setups"].contains($0.section) })
    }
    @Test func noStyleHasConflicts() {
        for s in ShortcutStyle.allCases { var c = Config(); c.style = s; #expect(c.conflicts().isEmpty, "\(s)") }
    }
}

@Suite struct ConfigTests {
    @Test func templateMatchesDefaults() {
        let t = TOMLFile(Config.template)
        #expect(t.badLines.isEmpty)
        var c = Config(t)
        for (a, b) in zip(c.layout.presets, Config().layout.presets) { #expect(abs(a - b) < 0.001) }
        c.layout.presets = Config().layout.presets
        #expect(c == Config())
    }
    @Test func borderColour() {
        #expect(Config().borderColor == "#F2452D")
        #expect(Config(TOMLFile("[look]\nborder_color = \"\"\n")).borderColor == "")
        #expect(Config(TOMLFile("[look]\nborder_color = \"#4C7DFF\" # mine\n")).borderColor == "#4C7DFF")
        #expect(Config(TOMLFile("[look]\nborder_width = 5\n")).borderColor == "#F2452D")
    }
    @Test func editsKeepComments() {
        var t = TOMLFile("# top\n[layout]\ngap_inner = 8 # tight\n\n[apps]\n")
        t.set("layout", "gap_inner", .number(12))
        t.set("apps", "com.x.y", .string("float"))
        t.set("look", "dim_others", .number(0.25))
        #expect(t.text.contains("# top") && t.text.contains("gap_inner = 12  # tight"))
        let c = Config(TOMLFile(t.text))
        #expect(c.layout.gapInner == 12 && c.apps["com.x.y"] == .float && c.dim == 0.25)
        t.set("apps", "com.x.y", nil)
        #expect(!t.text.contains("com.x.y"))
    }
    @Test func badInputFallsBack() {
        let t = TOMLFile("[layout]\ngap_inner = banana\nsliver_width = 9999\n[shortcuts.custom]\ncycle-width = \"\"\nfloat = \"nope+q\"\n")
        #expect(t.badLines == [2])
        let c = Config(t)
        #expect(c.layout.gapInner == 8 && c.layout.sliver == 40)
        #expect(c.chord(for: ShortcutAction.all.first { $0.id == "cycle-width" }!) == nil)
        #expect(c.chord(for: ShortcutAction.all.first { $0.id == "float" }!) != nil)
    }
}
