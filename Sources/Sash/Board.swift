import AppKit
import SashCore
import SwiftUI

/// The panel under the menu-bar icon. It never takes focus, so commands act on the window you were using.
final class BoardController: NSObject {
    private let item = NSStatusBar.system.statusItem(withLength: NSStatusItem.squareLength)
    private var panel: NSPanel?
    private var outside: [Any] = []
    private let app: AppController

    init(_ app: AppController) {
        self.app = app
        super.init()
        item.button?.target = self
        item.button?.action = #selector(toggle)
        item.button?.sendAction(on: [.leftMouseDown, .rightMouseDown])
        update(running: false)
    }

    func update(running: Bool) {
        item.button?.image = Self.glyph()
        item.button?.appearsDisabled = !running
        item.button?.toolTip = running ? "Sash" : "Sash is off"
    }

    /// The mark from brand/mark.svg: three windows on a sash, falling from shoulder to hip.
    static func glyph() -> NSImage {
        let i = NSImage(size: NSSize(width: 18, height: 18), flipped: true) { _ in
            NSColor.black.setFill()
            // Left and right side, then where the left side starts, the top ends, the right side ends and the bottom ends.
            for (l, r, a, b, c, d) in [(1.0, 5.0, 2.02, 2.52, 9.02, 8.52), (6, 12, 4.92, 6.58, 13.08, 11.42), (13, 17, 8.98, 9.48, 15.98, 15.48)] {
                let p = NSBezierPath()
                func curve(_ x: Double, _ y: Double, _ x1: Double, _ y1: Double, _ x2: Double, _ y2: Double) {
                    p.curve(to: NSPoint(x: x, y: y), controlPoint1: NSPoint(x: x1, y: y1), controlPoint2: NSPoint(x: x2, y: y2))
                }
                p.move(to: NSPoint(x: l, y: a))
                curve(l + 0.9, a - 0.9, l, a - 0.49, l + 0.4, a - 0.9)
                curve(l + 1.35, a - 0.78, l + 1.06, a - 0.9, l + 1.21, a - 0.86)
                p.line(to: NSPoint(x: r - 0.45, y: b))
                curve(r, b + 0.78, r - 0.17, b + 0.16, r, b + 0.46)
                p.line(to: NSPoint(x: r, y: c))
                curve(r - 0.9, c + 0.9, r, c + 0.49, r - 0.4, c + 0.9)
                curve(r - 1.35, c + 0.78, r - 1.06, c + 0.9, r - 1.21, c + 0.86)
                p.line(to: NSPoint(x: l + 0.45, y: d))
                curve(l, d - 0.78, l + 0.17, d - 0.16, l, d - 0.46)
                p.close(); p.fill()
            }
            return true
        }
        i.isTemplate = true
        i.accessibilityDescription = "Sash"
        return i
    }

    @objc func toggle() { if panel?.isVisible == true { close() } else { open() } }

    private func open() {
        guard let button = item.button, let window = button.window else { return }
        let host = NSHostingView(rootView: BoardView(app: app, engine: app.engine, updater: app.updater, close: { [weak self] in self?.close() }))
        let size = host.fittingSize
        let p = NSPanel(contentRect: NSRect(origin: .zero, size: size), styleMask: [.borderless, .nonactivatingPanel, .fullSizeContentView], backing: .buffered, defer: false)
        p.isOpaque = false; p.backgroundColor = .clear; p.hasShadow = true
        p.level = .popUpMenu; p.isReleasedWhenClosed = false; p.becomesKeyOnlyIfNeeded = true
        p.collectionBehavior = [.canJoinAllSpaces, .fullScreenAuxiliary, .ignoresCycle]
        let base = NSView(frame: NSRect(origin: .zero, size: size))
        base.wantsLayer = true; base.layer?.cornerRadius = 20; base.layer?.cornerCurve = .continuous; base.layer?.masksToBounds = true
        host.frame = NSRect(origin: .zero, size: size); host.autoresizingMask = [.width, .height]
        base.addSubview(host)
        p.contentView = base
        let anchor = window.convertToScreen(button.frame)
        let area = (window.screen ?? NSScreen.main)?.visibleFrame ?? .zero
        p.setFrame(NSRect(x: min(max(anchor.midX - size.width / 2, area.minX + 8), area.maxX - size.width - 8), y: anchor.minY - size.height - 6, width: size.width, height: size.height), display: true)
        p.orderFrontRegardless()
        panel = p
        item.button?.highlight(true)
        if let m = NSEvent.addGlobalMonitorForEvents(matching: [.leftMouseDown, .rightMouseDown], handler: { [weak self] _ in self?.close() }) { outside.append(m) }
    }

    #if DEBUG
    var view: NSView? { panel?.contentView }
    #endif

    func close() {
        outside.forEach(NSEvent.removeMonitor); outside = []
        item.button?.highlight(false)
        // Dropping the panel frees the SwiftUI view, so a closed board costs nothing.
        panel?.orderOut(nil); panel?.contentView = nil; panel = nil
    }
}

struct BoardView: View {
    @ObservedObject var app: AppController
    @ObservedObject var engine: Engine
    @ObservedObject var updater: Updater
    var close: () -> Void
    @State private var hint = ""

    private var snap: Snapshot { engine.snapshot }
    private let widths: [(Double, String)] = [(1.0 / 3, "One third of the screen."), (0.5, "Half the screen."), (2.0 / 3, "Two thirds of the screen."), (1, "The full width.")]

    var body: some View {
        VStack(spacing: 0) {
            if !app.trusted { permission } else {
                line
                HStack(alignment: .top, spacing: 18) {
                    VStack(alignment: .leading, spacing: 8) {
                        header("Width")
                        ForEach(widths, id: \.0) { r, text in widthTile(r, text) }
                    }.frame(width: 132)
                    VStack(alignment: .leading, spacing: 8) {
                        header("Layouts")
                        LazyVGrid(columns: Array(repeating: GridItem(.fixed(88), spacing: 8), count: 4), spacing: 8) {
                            ForEach(GridShape.allCases, id: \.self) { gridTile($0) }
                            stripTile
                        }
                    }.frame(width: 376)
                    rail
                }
                .padding(EdgeInsets(top: 14, leading: 18, bottom: 12, trailing: 18))
                Text(hint.isEmpty ? resting : hint).font(.system(size: 12)).foregroundStyle(.secondary).lineLimit(1)
                    .frame(maxWidth: .infinity).padding(.horizontal, 118)
                    .overlay(alignment: .leading) { update.padding(.leading, 18) }
                    .overlay(alignment: .trailing) { FootLink(.chat, "Feedback") { close(); app.giveFeedback() }.accessibilityLabel("Send feedback").padding(.trailing, 18) }.padding(.bottom, 12)
            }
        }
        .background(Color.page)
        .tint(.brandText)
        .fixedSize()
    }

    /// Your open windows, hanging in order.
    private var line: some View {
        ZStack(alignment: .topLeading) {
            Scenery(mid: 0.42, front: 0.2, deep: 1.15)
            HStack(spacing: 14) {
                Heading(title.0, em: title.1, size: 25).foregroundStyle(.white)
                Spacer()
                Button { close(); app.showMap() } label: { HStack(spacing: 7) { Glyph(.map, size: 16); Text("Map") } }.buttonStyle(Pill(kind: .clear, small: true)).disabled(!snap.running)
                    .onHover { hint = $0 ? "See every window, find one by name, and save or open a setup." : "" }
                Toggle("", isOn: Binding(get: { snap.running }, set: { engine.run($0 ? .start : .stop) }))
                    .toggleStyle(Switch())
                    .onHover { hint = $0 ? (snap.running ? "Turn Sash off and put your windows back." : "Turn Sash on.") : "" }
                    .accessibilityLabel("Sash")
            }.padding(.horizontal, 20).frame(height: 50)
            Cable().frame(height: 4).offset(y: 60)
            ScrollViewReader { reader in
                ScrollView(.horizontal, showsIndicators: false) {
                    HStack(spacing: 10) { ForEach(snap.items) { cabin($0).id($0.id) } }
                        .padding(.horizontal, 20).frame(minWidth: 614, alignment: .center).frame(height: 116, alignment: .top)
                }
                .onAppear { if let f = snap.focused { reader.scrollTo(f, anchor: .center) } }
            }.offset(y: 54)
        }.frame(width: 614, height: 172).clipped()
    }

    @ViewBuilder private var update: some View {
        switch updater.state {
        case .ready(let v): FootLink(.download, "Update to \(v)", bright: true) { updater.restart() }.onHover { hint = $0 ? "Restarts Sash. It takes a second." : "" }
        case .out(let v): FootLink(.download, "Get \(v)", bright: true) { close(); NSWorkspace.shared.open(Updater.page(v)) }
        default: EmptyView()
        }
    }

    private var resting: String {
        if !snap.running { return "Your windows are where you left them." }
        return snap.items.isEmpty ? "Open a window and it joins the line." : "Click a cabin to go to its window."
    }

    private var title: (String, String) {
        let n = snap.items.count, words = ["No", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten"]
        if !snap.running { return ("Sash is", "off") }
        if n == 0 { return ("No windows", "here") }
        return ("\(n < words.count ? words[n] : String(n)) window\(n == 1 ? "" : "s")", n == 1 ? "open" : "in a row")
    }

    private func cabin(_ i: Snapshot.Item) -> some View {
        let on = i.id == snap.focused
        return Button { engine.pick(i.id) } label: {
            VStack(spacing: -3) {
                Hanger().frame(width: 34, height: 28)
                Cabin(paint: Int(i.id)) { icon(i.id, 26) }.frame(width: 64, height: 68)
                    .padding(3).overlay { if on { RoundedRectangle(cornerRadius: 13, style: .continuous).strokeBorder(Color.vermilion, lineWidth: 3).background(RoundedRectangle(cornerRadius: 13, style: .continuous).strokeBorder(.white, lineWidth: 1).padding(-1)) } }
            }
        }
        .buttonStyle(Swing()).onHover { hint = $0 ? i.title : "" }.accessibilityLabel(i.title).accessibilityAddTraits(on ? .isSelected : [])
    }

    private func header(_ t: String) -> some View {
        Text(t).font(.system(size: 12, weight: .semibold)).foregroundStyle(.secondary).accessibilityAddTraits(.isHeader)
    }

    private var permission: some View {
        ZStack(alignment: .top) {
            Scenery(cable: 0.6, cabins: "bdf", scale: 0.36, mid: 0.34, front: 0.18, deep: 1.25)
            VStack(spacing: 9) {
                Heading("Allow Sash to", em: "move windows", size: 30)
                Text("Turn Sash on in Accessibility. It starts by itself as soon as you do.").font(.system(size: 13.5))
                HStack(spacing: 10) {
                    Button("Open Accessibility Settings") { app.askForPermission(); close() }.buttonStyle(Pill(kind: .light, small: true))
                    Button("Quit Sash") { NSApp.terminate(nil) }.buttonStyle(Pill(kind: .clear, small: true))
                }.padding(.top, 7)
            }.foregroundStyle(.white).padding(.top, 24)
        }.frame(width: 480, height: 300)
    }

    // MARK: Tiles

    private func icon(_ id: WindowID?, _ size: Double) -> some View {
        Group {
            if let i = snap.items.first(where: { $0.id == id }), let image = engine.icon(i.pid) { Image(nsImage: image).resizable().interpolation(.high) } else { Color.clear }
        }.frame(width: size, height: size)
    }

    private func widthTile(_ r: Double, _ text: String) -> some View {
        let on = snap.grid == nil && snap.ratio.map { abs($0 - r) < 0.02 } == true
        return Tile(selected: on, label: text) { hint = $0 } action: { engine.run(.width(r)) } content: {
            GeometryReader { g in
                HStack(spacing: 3) {
                    RoundedRectangle(cornerRadius: 5).fill(on ? Color.vermilion : Color(nsColor: Brand.quiet))
                        .overlay(icon(snap.focused, 18))
                        .frame(width: r == 1 ? g.size.width : (g.size.width + 3) * r - 3)
                    if r < 1 { RoundedRectangle(cornerRadius: 5).fill(.primary.opacity(0.08)) }
                }
            }
        }
        .frame(height: 43).disabled(!snap.running || snap.items.isEmpty)
    }

    private func gridTile(_ g: GridShape) -> some View {
        let ids = engine.preview(g), cells = g.cells
        let chord = ShortcutAction.all.first { $0.command == .grid(g) }.flatMap { app.store.config.chord(for: $0) }
        return Tile(selected: snap.grid == g, label: g.summary, chord: chord) { hint = $0 } action: { engine.run(.grid(g)) } content: {
            GeometryReader { geo in
                ForEach(cells.indices, id: \.self) { k in
                    let c = cells[k], w = geo.size.width + 3, h = geo.size.height + 3
                    RoundedRectangle(cornerRadius: 4).fill(.primary.opacity(0.09))
                        .overlay(icon(k < ids.count ? ids[k] : nil, g.slots > 3 ? 13 : 16))
                        .frame(width: w * c.w - 3, height: h * c.h - 3)
                        .offset(x: w * c.x, y: h * c.y)
                }
            }
        }.frame(height: 86).disabled(!snap.running || snap.items.isEmpty)
    }

    private var stripTile: some View {
        let chord = ShortcutAction.all.first { $0.command == .strip }.flatMap { app.store.config.chord(for: $0) }
        return Tile(selected: snap.running && snap.grid == nil, label: "The strip, with the widths you chose.", chord: chord) { hint = $0 } action: { engine.run(.strip) } content: {
            HStack(spacing: 3) {
                ForEach(0..<4, id: \.self) { k in
                    RoundedRectangle(cornerRadius: 4).fill(.primary.opacity(0.09))
                        .overlay(icon(k < snap.items.count ? snap.items[k].id : nil, 11))
                }
            }
        }.frame(height: 86).disabled(!snap.running)
    }

    private var rail: some View {
        VStack(spacing: 8) {
            RailButton(.settings, "Settings") { hint = $0 } action: { close(); app.showSettings(.general) }
            RailButton(.keys, "Shortcuts") { hint = $0 } action: { close(); app.showSettings(.shortcuts) }
            RailButton(snap.floating ? .strip : .float, snap.floating ? "Return this window to the strip" : "Float this window") { hint = $0 } action: { engine.run(.float) }
                .disabled(!snap.running)
            RailButton(.moon, app.store.config.dim > 0 ? "Stop dimming other windows" : "Dim other windows", on: app.store.config.dim > 0) { hint = $0 } action: { app.store.set("look", "dim_others", .number(app.store.config.dim > 0 ? 0 : 0.3)) }
            Spacer()
            RailButton(.power, "Quit Sash and put windows back") { hint = $0 } action: { NSApp.terminate(nil) }
        }
    }
}

/// Cabins sway a little when you point at them, and more when you press.
private struct Swing: ButtonStyle {
    func makeBody(configuration c: Configuration) -> some View { Face(configuration: c) }
    private struct Face: View {
        var configuration: Configuration
        @State private var over = false
        @Environment(\.accessibilityReduceMotion) private var still
        var body: some View {
            configuration.label.contentShape(Rectangle())
                .rotationEffect(.degrees(still ? 0 : configuration.isPressed ? 5 : over ? 2.4 : 0), anchor: UnitPoint(x: 0.5, y: 0.06))
                .animation(.spring(response: 0.42, dampingFraction: 0.3), value: over).animation(.spring(response: 0.3, dampingFraction: 0.35), value: configuration.isPressed)
                .onHover { over = $0 }
        }
    }
}

private struct Tile<Content: View>: View {
    var selected: Bool
    var label: String
    var chord: Chord?
    var onHint: (String) -> Void
    var action: () -> Void
    @ViewBuilder var content: () -> Content
    @State private var hovering = false

    var body: some View {
        Button(action: action) {
            VStack(spacing: 4) {
                content()
                if let chord { Text(chord.caps.joined()).font(.system(size: 10)).foregroundStyle(.secondary) }
            }
            .padding(5)
            .background(RoundedRectangle(cornerRadius: 11).fill(Color.tile).shadow(color: .black.opacity(hovering ? 0.16 : 0.07), radius: hovering ? 4 : 1.5, y: hovering ? 2 : 1))
            .overlay(RoundedRectangle(cornerRadius: 11).strokeBorder(Color.vermilion, lineWidth: selected ? 2 : 0))
            .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .onHover { hovering = $0; onHint($0 ? label : "") }
        .accessibilityLabel(label).accessibilityHint(chord.map { "Shortcut: \($0.spoken)" } ?? "").accessibilityAddTraits(selected ? .isSelected : [])
    }
}

/// A small link in the bottom line of the board.
private struct FootLink: View {
    var glyph: Glyph.Name, text: String, bright = false
    var action: () -> Void
    @State private var over = false
    init(_ glyph: Glyph.Name, _ text: String, bright: Bool = false, action: @escaping () -> Void) { self.glyph = glyph; self.text = text; self.bright = bright; self.action = action }
    var body: some View {
        Button(action: action) {
            HStack(spacing: 5) { Glyph(glyph, size: 14); Text(text) }.font(.system(size: 12, weight: .medium)).foregroundStyle(bright ? AnyShapeStyle(Color.brandText) : AnyShapeStyle(over ? .primary : .secondary)).contentShape(Rectangle())
        }.buttonStyle(.plain).onHover { over = $0 }
    }
}

private struct RailButton: View {
    var glyph: Glyph.Name, label: String, on = false
    var onHint: (String) -> Void
    var action: () -> Void
    @State private var hovering = false
    init(_ glyph: Glyph.Name, _ label: String, on: Bool = false, onHint: @escaping (String) -> Void, action: @escaping () -> Void) {
        self.glyph = glyph; self.label = label; self.on = on; self.onHint = onHint; self.action = action
    }
    var body: some View {
        Button(action: action) {
            Glyph(glyph, size: 18).foregroundStyle(on ? Color.vermilion : .primary).frame(width: 34, height: 34)
                .background(RoundedRectangle(cornerRadius: 11).fill(Color.tile).shadow(color: .black.opacity(hovering ? 0.16 : 0.07), radius: hovering ? 4 : 1.5, y: hovering ? 2 : 1))
                .contentShape(Rectangle())
        }
        .buttonStyle(.plain).onHover { hovering = $0; onHint($0 ? label : "") }.accessibilityLabel(label).accessibilityAddTraits(on ? .isSelected : [])
    }
}
