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
        let host = NSHostingView(rootView: BoardView(app: app, engine: app.engine, close: { [weak self] in self?.close() }))
        let size = host.fittingSize
        let p = NSPanel(contentRect: NSRect(origin: .zero, size: size), styleMask: [.borderless, .nonactivatingPanel, .fullSizeContentView], backing: .buffered, defer: false)
        p.isOpaque = false; p.backgroundColor = .clear; p.hasShadow = true
        p.level = .popUpMenu; p.isReleasedWhenClosed = false; p.becomesKeyOnlyIfNeeded = true
        p.collectionBehavior = [.canJoinAllSpaces, .fullScreenAuxiliary, .ignoresCycle]
        let glass = NSVisualEffectView(frame: NSRect(origin: .zero, size: size))
        glass.material = .popover; glass.state = .active; glass.blendingMode = .behindWindow
        glass.wantsLayer = true; glass.layer?.cornerRadius = 18; glass.layer?.cornerCurve = .continuous; glass.layer?.masksToBounds = true
        host.frame = NSRect(origin: .zero, size: size); host.autoresizingMask = [.width, .height]
        glass.addSubview(host)
        p.contentView = glass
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
    var close: () -> Void
    @State private var hint = ""

    private var snap: Snapshot { engine.snapshot }
    private let widths: [(Double, String)] = [(1.0 / 3, "One third of the screen."), (0.5, "Half the screen."), (2.0 / 3, "Two thirds of the screen."), (1, "The full width.")]

    var body: some View {
        VStack(alignment: .leading, spacing: 14) {
            if !app.trusted { permission } else {
                HStack(alignment: .top, spacing: 16) {
                    VStack(alignment: .leading, spacing: 8) {
                        header("Width")
                        ForEach(widths, id: \.0) { r, text in widthTile(r, text) }
                    }.frame(width: 132)
                    Divider()
                    VStack(alignment: .leading, spacing: 8) {
                        header("Layouts")
                        chips
                        LazyVGrid(columns: Array(repeating: GridItem(.fixed(88), spacing: 8), count: 4), spacing: 8) {
                            ForEach(GridShape.allCases, id: \.self) { gridTile($0) }
                            stripTile
                        }
                    }.frame(width: 376)
                    Divider()
                    rail
                }
                .frame(height: 262)
            }
            Divider()
            Text(hint.isEmpty ? status : hint).font(.system(size: 11.5)).foregroundStyle(.secondary).lineLimit(1)
        }
        .padding(16)
        .background(Color(nsColor: Brand.boardWash))
        .tint(.brandText)
        .fixedSize()
    }

    private var status: String {
        if !app.trusted { return "Sash needs one permission to move windows." }
        if !snap.running { return "Sash is off. Your windows are where you left them." }
        return snap.items.isEmpty ? "No windows on this Space yet." : "\(snap.items.count) window\(snap.items.count == 1 ? "" : "s") on this strip."
    }

    private func header(_ t: String) -> some View {
        Text(t).font(.system(size: 11.5, weight: .semibold)).foregroundStyle(.secondary).accessibilityAddTraits(.isHeader)
    }

    private var permission: some View {
        HStack(alignment: .top, spacing: 14) {
            Image(nsImage: NSApp.applicationIconImage).resizable().frame(width: 48, height: 48).accessibilityHidden(true)
            VStack(alignment: .leading, spacing: 12) {
                VStack(alignment: .leading, spacing: 4) {
                    Text("Allow Sash to move windows").font(.system(size: 15, weight: .semibold))
                    Text("Turn Sash on in Accessibility. It starts by itself as soon as you do.").foregroundStyle(.secondary)
                }
                HStack {
                    Button("Open Accessibility Settings") { app.askForPermission(); close() }.buttonStyle(.borderedProminent).tint(.vermilionDeep)
                    Button("Quit Sash") { NSApp.terminate(nil) }
                }
            }
        }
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
        .frame(height: 47).disabled(!snap.running || snap.items.isEmpty)
    }

    private var chips: some View {
        ScrollView(.horizontal, showsIndicators: false) {
            HStack(spacing: 6) {
                ForEach(snap.items) { i in
                    let on = i.id == snap.focused
                    Button { engine.pick(i.id) } label: {
                        icon(i.id, 22).padding(5)
                            .background(RoundedRectangle(cornerRadius: 9).fill(.primary.opacity(on ? 0.12 : 0.05)))
                            .overlay(RoundedRectangle(cornerRadius: 9).strokeBorder(Color.vermilion, lineWidth: on ? 2 : 0))
                    }
                    .buttonStyle(.plain).onHover { hint = $0 ? i.title : "" }.accessibilityLabel(i.title).accessibilityAddTraits(on ? .isSelected : [])
                }
            }
        }.frame(height: 34)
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
            RailButton(symbol: "gearshape", label: "Settings") { hint = $0 } action: { close(); app.showSettings(.general) }
            RailButton(symbol: "keyboard", label: "Shortcuts") { hint = $0 } action: { close(); app.showSettings(.shortcuts) }
            RailButton(symbol: "power", label: "Quit Sash and put windows back") { hint = $0 } action: { NSApp.terminate(nil) }
            Spacer()
            RailButton(symbol: snap.floating ? "macwindow.badge.plus" : "macwindow.on.rectangle", label: snap.floating ? "Return this window to the strip" : "Float this window") { hint = $0 } action: { engine.run(.float) }
                .disabled(!snap.running)
            RailButton(symbol: app.store.config.dim > 0 ? "moon.fill" : "moon", label: app.store.config.dim > 0 ? "Stop dimming other windows" : "Dim other windows") { hint = $0 } action: { app.store.set("look", "dim_others", .number(app.store.config.dim > 0 ? 0 : 0.3)) }
            Toggle("", isOn: Binding(get: { snap.running }, set: { engine.run($0 ? .start : .stop) }))
                .toggleStyle(.switch).labelsHidden().controlSize(.small)
                .onHover { hint = $0 ? (snap.running ? "Turn Sash off and put windows back" : "Turn Sash on") : "" }
                .accessibilityLabel("Sash")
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
            .background(RoundedRectangle(cornerRadius: 10).fill(selected ? Color.vermilion.opacity(0.14) : .primary.opacity(hovering ? 0.08 : 0.035)))
            .overlay(RoundedRectangle(cornerRadius: 10).strokeBorder(selected ? Color.vermilion : .primary.opacity(hovering ? 0.18 : 0.07), lineWidth: selected ? 1.5 : 1))
            .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .onHover { hovering = $0; onHint($0 ? label : "") }
        .accessibilityLabel(label).accessibilityHint(chord.map { "Shortcut: \($0.spoken)" } ?? "").accessibilityAddTraits(selected ? .isSelected : [])
    }
}

private struct RailButton: View {
    var symbol: String
    var label: String
    var onHint: (String) -> Void
    var action: () -> Void
    @State private var hovering = false
    var body: some View {
        Button(action: action) {
            Image(systemName: symbol).font(.system(size: 13)).frame(width: 30, height: 30)
                .background(RoundedRectangle(cornerRadius: 9).fill(.primary.opacity(hovering ? 0.12 : 0.05)))
                .contentShape(Rectangle())
        }
        .buttonStyle(.plain).onHover { hovering = $0; onHint($0 ? label : "") }.accessibilityLabel(label)
    }
}
