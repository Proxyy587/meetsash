import Foundation
import Testing
@testable import SashCore

@Suite struct SetupTests {
    private func spot(_ a: String, _ t: String = "") -> Setup.Spot { .init(app: a, name: a, title: t) }
    private func place(_ s: [Setup.Spot], ratio: Double = 0.5, tabbed: Bool = false) -> Setup.Place { .init(spots: s, weights: s.map { _ in 1 }, active: 0, tabbed: tabbed, ratio: ratio) }

    @Test func namesAreTidy() {
        let rows = [Setup.Row(display: 0, places: [place([spot("a")])], grid: nil)]
        #expect(Setup(name: "  Deep \n work ", rows: rows)?.name == "Deep work")
        // A plain number would be mistaken for a position in the list.
        for bad in ["", "   ", "7", String(repeating: "x", count: 41)] { #expect(Setup(name: bad, rows: rows) == nil) }
        #expect(Setup(name: "Empty", rows: [.init(display: 0, places: [], grid: nil)]) == nil)
    }

    @Test func seatsWindows() {
        let s = Setup(name: "Work", rows: [
            .init(display: 0, places: [place([spot("web", "Docs")], ratio: 0.75), place([spot("term"), spot("web", "Mail")], tabbed: true)], grid: .two),
            .init(display: 1, places: [place([spot("chat")])], grid: nil),
        ])!
        #expect(s.apps == ["web", "term", "chat"])
        // The titles say which browser window goes where, whatever order they come in.
        let r = s.seat([.init(id: 1, app: "web", title: "Mail"), .init(id: 2, app: "web", title: "Docs"), .init(id: 3, app: "term", title: "zsh"), .init(id: 4, app: "chat", title: "Hi")])
        #expect(r[0].columns.map(\.windows) == [[2], [3, 1]] && r[0].columns[0].width == .ratio(0.75) && r[0].columns[1].tabbed && r[0].row.grid == .two)
        #expect(r[1].columns.map(\.windows) == [[4]])
        // Missing windows leave no holes, and one left alone is not a tab.
        let few = s.seat([.init(id: 5, app: "web", title: "Other"), .init(id: 9, app: "else", title: "")])
        #expect(few[0].columns.map(\.windows) == [[5]] && few[1].columns.isEmpty)
        #expect(s.seat([.init(id: 3, app: "term", title: "")])[0].columns.allSatisfy { !$0.tabbed })
    }

    @Test func survivesDisk() throws {
        let s = Setup(name: "Work", rows: [.init(display: 0, places: [place([spot("a", "t")])], grid: .leftStack)])!
        #expect(try JSONDecoder().decode([Setup].self, from: JSONEncoder().encode([s])) == [s])
    }
}
