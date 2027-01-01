import AppKit
import Carbon.HIToolbox
import SashCore
import SwiftUI

/// Every window Sash knows, as cabins on one cable for each display. Type to find one, or drag it to another place.
final class MapController {
    private var panel: KeyPanel?
    private let app: AppController
    private var model: MapModel?
    init(_ app: AppController) { self.app = app }

    @discardableResult
    func toggle() -> Bool {
        if panel != nil { close(); return true }
        guard app.engine.running else { return false }
        let m = MapModel(app.engine), area = (NSScreen.screens.first { NSMouseInRect(app.engine.pointerAt(), $0.frame, false) } ?? NSScreen.main)?.visibleFrame ?? .zero
        let host = NSHostingView(rootView: MapView(model: m, setups: app.setups, open: { [weak self] in self?.go($0) }, openSetup: { [weak self] in self?.close(); self?.app.setups.open($0) }))
        let size = NSSize(width: min(MapView.width, area.width - 40), height: min(MapView.height(m), area.height - 40))
        let p = KeyPanel(), base = NSView(frame: NSRect(origin: .zero, size: size))
        p.appearance = NSAppearance(named: .darkAqua); p.hasShadow = true
        base.wantsLayer = true; base.layer?.cornerRadius = 24; base.layer?.cornerCurve = .continuous; base.layer?.masksToBounds = true
        host.sizingOptions = []; host.frame = base.bounds; host.autoresizingMask = [.width, .height]; base.addSubview(host)
        p.contentView = base
        p.setFrame(NSRect(x: (area.midX - size.width / 2).rounded(), y: (area.midY - size.height / 2 + area.height * 0.04).rounded(), width: size.width, height: size.height), display: true)
        panel = p; model = m
        p.alphaValue = 0
        p.listen(keys: { [weak self] in self?.key($0) ?? false }, leave: { [weak self] in self?.close() })
        NSAnimationContext.runAnimationGroup { $0.duration = 0.12; p.animator().alphaValue = 1 }
        return true
    }

    private func key(_ e: NSEvent) -> Bool {
        guard let m = model else { return false }
        if let name = m.naming {
            switch Int(e.keyCode) {
            case kVK_Escape: m.naming = nil
            case kVK_Return, kVK_ANSI_KeypadEnter: if m.canName(name), app.setups.save(name) { m.naming = nil }
            default: return false
            }
            return true
        }
        switch Int(e.keyCode) {
        case kVK_Escape: if m.query.isEmpty { close() } else { m.query = "" }
        case kVK_Return, kVK_ANSI_KeypadEnter: if let id = m.selected { go(id) }
        case kVK_LeftArrow: m.step(-1)
        case kVK_RightArrow: m.step(1)
        case kVK_UpArrow: m.jump(-1)
        case kVK_DownArrow: m.jump(1)
        default: return false
        }
        return true
    }

    private func go(_ id: WindowID) { close(); app.engine.pick(id) }

    func close() {
        guard let p = panel else { return }
        panel = nil; model = nil
        p.dismiss(); p.contentView = nil
    }

    #if DEBUG
    static func picture(_ app: AppController, query: String) -> NSView {
        let m = MapModel(app.engine)
        if query.hasPrefix("name:") { m.naming = String(query.dropFirst(5)) } else { m.query = query }
        let v = NSHostingView(rootView: MapView(model: m, setups: app.setups, open: { _ in }, openSetup: { _ in }))
        v.frame = NSRect(x: 0, y: 0, width: MapView.width, height: MapView.height(m))
        return v
    }
    #endif
}

final class MapModel: ObservableObject {
    typealias Item = Engine.MapRow.Item
    @Published private(set) var rows: [Engine.MapRow] = []
    @Published private(set) var loose: [Item] = []
    @Published var selected: WindowID?
    @Published var query = "" { didSet { if query != oldValue { settle() } } }
    /// What you are typing as the name of a new setup.
    @Published var naming: String?
    let engine: Engine

    func canName(_ n: String) -> Bool { let t = n.trimmingCharacters(in: .whitespaces); return !t.isEmpty && t.count <= Setup.longestName && Int(t) == nil && !rows.allSatisfy(\.columns.isEmpty) }

    init(_ e: Engine) { engine = e; refresh(); selected = e.snapshot.focused ?? all.first?.id }

    func refresh() { (rows, loose) = engine.map() }
    private var all: [Item] { rows.flatMap { $0.columns.flatMap { $0 } } + loose }

    func matches(_ i: Item) -> Bool {
        let text = "\(i.app) \(i.title)".lowercased()
        return query.lowercased().split(separator: " ").allSatisfy { text.contains($0) }
    }
    /// Lines of windows that match, for moving around with the keyboard.
    private var lines: [[Item]] { (rows.map { $0.columns.flatMap { $0 } } + [loose]).map { $0.filter(matches) }.filter { !$0.isEmpty } }

    private func settle() { if let s = selected, all.contains(where: { $0.id == s && matches($0) }) { return }; selected = lines.first?.first?.id }

    func step(_ d: Int) {
        let list = lines.flatMap { $0 }
        guard !list.isEmpty else { return }
        let i = list.firstIndex { $0.id == selected } ?? 0
        selected = list[(i + d + list.count) % list.count].id
    }
    func jump(_ d: Int) {
        let l = lines
        guard let r = l.firstIndex(where: { $0.contains { $0.id == selected } }), l.indices.contains(r + d), let i = l[r].firstIndex(where: { $0.id == selected }) else { return }
        selected = l[r + d][min(i, l[r + d].count - 1)].id
    }

    func move(_ id: WindowID, to key: StripKey, at index: Int) { engine.move(id, to: key, at: index); refresh() }
}

struct MapView: View {
    @ObservedObject var model: MapModel
    @ObservedObject var setups: Setups
    var open: (WindowID) -> Void
    var openSetup: (Setup) -> Void
    @FocusState private var typing: Bool
    @FocusState private var christening: Bool
    @State private var held: (item: MapModel.Item, at: CGPoint)?
    @State private var places = Places()
    @Environment(\.accessibilityReduceMotion) private var still

    static let width = 900.0
    private static let head = 84.0, line = 164.0, foot = 58.0
    static func height(_ m: MapModel) -> Double { head + line * Double(max(1, m.rows.count + (m.loose.isEmpty ? 0 : 1))) + foot }

    /// Where rows and their columns are, for finding out what a cabin is dragged to.
    struct Places: Equatable { var rows: [StripKey: CGRect] = [:]; var columns: [WindowID: CGRect] = [:] }
    private struct Found: PreferenceKey {
        static let defaultValue = Places()
        static func reduce(value: inout Places, nextValue: () -> Places) { let n = nextValue(); value.rows.merge(n.rows) { $1 }; value.columns.merge(n.columns) { $1 } }
    }

    var body: some View {
        VStack(spacing: 0) {
            HStack(spacing: 20) {
                Heading("Where is", em: "everything?", size: 32).fixedSize()
                Spacer()
                HStack(spacing: 9) {
                    Glyph(.search, size: 17)
                    TextField("", text: $model.query, prompt: Text("Find a window").foregroundColor(.white.opacity(0.65))).textFieldStyle(.plain).font(.system(size: 15)).focused($typing).accessibilityLabel("Find a window")
                }.padding(.horizontal, 14).frame(width: 270, height: 38).background(Capsule().fill(.black.opacity(0.28))).overlay(Capsule().strokeBorder(.white.opacity(0.3), lineWidth: 1))
            }.padding(.horizontal, 28).frame(height: Self.head)
            ScrollView(.vertical, showsIndicators: false) {
                VStack(spacing: 0) {
                    ForEach(model.rows) { r in row(r.name, r.columns, r.key, live: r.visible) }
                    if !model.loose.isEmpty { row("Floating or put away", model.loose.map { [$0] }, nil, live: false) }
                }
            }
            footer
        }
        .foregroundStyle(.white)
        .background { GeometryReader { g in Scenery(mid: 130 / g.size.height, front: 50 / g.size.height, deep: 1.5) } }
        .coordinateSpace(name: "map")
        .onPreferenceChange(Found.self) { places = $0 }
        .overlay(alignment: .topLeading) { carried }
        .onAppear { typing = true }
        .environment(\.colorScheme, .dark)
    }

    /// Setups live here: open one, save the row on screen, or right-click one to change it.
    private var footer: some View {
        HStack(spacing: 8) {
            if let name = model.naming {
                HStack(spacing: 9) {
                    Glyph(.saved, size: 15)
                    TextField("", text: Binding(get: { model.naming ?? "" }, set: { model.naming = $0 }), prompt: Text("Name this row, for example Morning").foregroundColor(.white.opacity(0.65)))
                        .textFieldStyle(.plain).font(.system(size: 14)).focused($christening).accessibilityLabel("Name of the setup")
                }.padding(.horizontal, 12).frame(width: 290, height: 32).background(Capsule().fill(.black.opacity(0.4))).overlay(Capsule().strokeBorder(.white.opacity(0.3), lineWidth: 1)).onAppear { christening = true }
                Button(setups.list.contains { $0.id == name.trimmingCharacters(in: .whitespaces).lowercased() } ? "Replace" : "Save") { if setups.save(name) { model.naming = nil } }.buttonStyle(Pill(small: true)).disabled(!model.canName(name))
                Button("Cancel") { model.naming = nil }.buttonStyle(Pill(kind: .clear, small: true))
                Spacer()
            } else {
                Button { model.naming = "" } label: { HStack(spacing: 7) { Glyph(.plus, size: 14); Text("Save this row") } }.buttonStyle(Pill(kind: .clear, small: true)).disabled(model.rows.allSatisfy(\.columns.isEmpty))
                    .help("Saves the apps on screen with their order, widths and layout, to open again with one key")
                ScrollView(.horizontal, showsIndicators: false) { HStack(spacing: 8) { ForEach(Array(setups.list.enumerated()), id: \.element.id) { i, s in saved(i, s) } } }
            }
            Text(setups.trouble ?? "Drag a cabin to move its window").font(.system(size: 13, weight: .medium)).lineLimit(1).padding(.horizontal, 12).padding(.vertical, 5).background(Capsule().fill(.black.opacity(0.4))).layoutPriority(setups.trouble == nil ? 1 : 0)
        }.padding(.horizontal, 24).padding(.bottom, 14).frame(height: Self.foot, alignment: .bottom)
            .onChange(of: model.naming == nil) { _, done in if done { typing = true } }
    }

    private func saved(_ i: Int, _ s: Setup) -> some View {
        Button { openSetup(s) } label: { HStack(spacing: 7) { Glyph(.saved, size: 15); Text(s.name) } }.buttonStyle(Pill(kind: .clear, small: true))
            .help(i < 9 ? "Opens with ⌃⌥⇧ \(i + 1), unless you changed that key. Right-click for more." : "Right-click for more.")
            .contextMenu {
                Button("Replace with the row on screen") { setups.save(s.name) }
                Button("Move left") { setups.move(s, by: -1) }.disabled(i == 0)
                Button("Move right") { setups.move(s, by: 1) }.disabled(i == setups.list.count - 1)
                Divider()
                Button("Delete") { setups.delete(s.name) }
            }
    }

    private func row(_ name: String, _ columns: [[MapModel.Item]], _ key: StripKey?, live: Bool) -> some View {
        VStack(spacing: 0) {
            Text(name).font(.system(size: 13.5, weight: .semibold)).shadow(color: .black.opacity(0.5), radius: 2.5).frame(maxWidth: .infinity).frame(height: 24)
            ZStack(alignment: .top) {
                if key != nil { Cable().frame(height: 4).offset(y: 7) }
                ScrollViewReader { reader in
                    ScrollView(.horizontal, showsIndicators: false) {
                        HStack(alignment: .top, spacing: 14) {
                            ForEach(columns, id: \.first?.id) { c in cabin(c, hangs: key != nil, live: live) }
                            if columns.isEmpty { Text("No windows here").font(.system(size: 14)).opacity(0.8).padding(.top, 46) }
                        }.padding(.horizontal, 28).frame(minWidth: Self.width)
                    }
                    .onAppear { if let s = model.selected { reader.scrollTo(s) } }
                    .onChange(of: model.selected) { _, s in if let s { withAnimation(still ? nil : .easeOut(duration: 0.18)) { reader.scrollTo(s) } } }
                }
                if let key, let t = target, t.key == key, let r = places.rows[key] {
                    Capsule().fill(Color.vermilion).frame(width: 5, height: 84).position(x: t.x - r.minX, y: 66)
                }
            }.frame(height: Self.line - 24, alignment: .top)
        }
        .background { if let key { GeometryReader { g in Color.clear.preference(key: Found.self, value: Places(rows: live ? [key: g.frame(in: .named("map"))] : [:])) } } }
    }

    private func cabin(_ c: [MapModel.Item], hangs: Bool, live: Bool) -> some View {
        let lit = c.contains { $0.id == model.selected }, found = c.contains(where: model.matches), front = c.first { $0.id == model.selected } ?? c[0]
        return VStack(spacing: -2) {
            if hangs { Hanger().frame(width: 34, height: 27) } else { Color.clear.frame(width: 34, height: 16) }
            Cabin(paint: Int(c[0].id)) {
                HStack(spacing: 4) {
                    ForEach(c) { i in
                        Button { open(i.id) } label: {
                            (model.engine.icon(i.pid).map { Image(nsImage: $0).resizable().interpolation(.high) } ?? Image(systemName: "macwindow").resizable())
                                .frame(width: 36, height: 36).padding(3)
                                .background { if i.id == model.selected && c.count > 1 { RoundedRectangle(cornerRadius: 10).fill(Color.vermilion.opacity(0.55)) } }
                        }
                        .buttonStyle(.plain).id(i.id).opacity(model.matches(i) ? 1 : 0.35).accessibilityLabel("\(i.app), \(i.title)")
                        .simultaneousGesture(DragGesture(minimumDistance: 7, coordinateSpace: .named("map")).onChanged { if live { held = (i, $0.location) } }.onEnded { _ in letGo() })
                    }
                }
            }
            .frame(width: 60 + Double(c.count) * 46, height: 78)
            .overlay { if lit { RoundedRectangle(cornerRadius: 13, style: .continuous).strokeBorder(.white, lineWidth: 1.2).padding(-5.2); RoundedRectangle(cornerRadius: 12, style: .continuous).strokeBorder(Color.vermilion, lineWidth: 3.4).padding(-4) } }
            Text(front.title).font(.system(size: 12.5, weight: lit ? .semibold : .medium)).lineLimit(1).shadow(color: .black.opacity(0.7), radius: 2.5).frame(width: 66 + Double(c.count) * 46).padding(.top, 9)
        }
        .opacity(found ? held.map { h in c.contains { $0.id == h.item.id } ? 0.4 : 1 } ?? 1 : 0.22)
        .animation(still ? nil : .easeOut(duration: 0.15), value: found)
        .background { GeometryReader { g in Color.clear.preference(key: Found.self, value: Places(columns: c.count == 1 && c[0].id == held?.item.id ? [:] : [c[0].id: g.frame(in: .named("map"))])) } }
        .help(c.map(\.title).joined(separator: "\n"))
    }

    /// The gap under the cabin you hold.
    private var target: (key: StripKey, index: Int, x: Double)? {
        guard let held, let key = places.rows.first(where: { $0.value.contains(held.at) })?.key, let row = model.rows.first(where: { $0.key == key }) else { return nil }
        // Without the held window's own column when it is alone in it, just as the row itself counts them.
        let boxes = row.columns.filter { $0.map(\.id) != [held.item.id] }.compactMap { places.columns[$0[0].id] }
        let i = boxes.filter { $0.midX < held.at.x }.count
        let x = boxes.isEmpty ? places.rows[key]?.midX ?? 0 : i < boxes.count ? boxes[i].minX - 7 : boxes[i - 1].maxX + 7
        return (key, i, Double(x))
    }

    private func letGo() {
        if let h = held, let t = target { withAnimation(still ? nil : .spring(response: 0.3, dampingFraction: 0.8)) { model.move(h.item.id, to: t.key, at: t.index) } }
        held = nil
    }

    @ViewBuilder private var carried: some View {
        if let h = held, let i = model.engine.icon(h.item.pid) {
            Image(nsImage: i).resizable().frame(width: 52, height: 52).rotationEffect(.degrees(still ? 0 : -5)).shadow(color: .black.opacity(0.4), radius: 9, y: 5).position(h.at).allowsHitTesting(false)
        }
    }
}
