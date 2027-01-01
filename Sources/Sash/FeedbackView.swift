import AppKit
import SashCore
import SwiftUI
import UniformTypeIdentifiers

/// One message on its way to us. It outlives the window, so closing it by accident loses nothing.
final class FeedbackDraft: ObservableObject {
    struct Picture: Identifiable { let id = UUID(); var data: Data, image: NSImage }
    enum Stage { case writing, sending, sent }

    @Published var form = Feedback()
    @Published var pictures: [Picture] = []
    @Published var tellsSetup = true
    @Published var stage = Stage.writing
    @Published var trouble: String?

    /// Our website, which passes messages on, see docs/feedback.md. The address is from web/FEEDBACK_ADDRESS. Copies built without one send people to GitHub instead.
    static let relay: URL? = {
        #if DEBUG
        if let u = ProcessInfo.processInfo.environment["SASH_FEEDBACK_URL"] { return URL(string: u) }
        #endif
        return (Bundle.main.object(forInfoDictionaryKey: "SashFeedbackURL") as? String).flatMap(URL.init)
    }()

    #if DEBUG
    static var clipboard = NSPasteboard.general
    #else
    static let clipboard = NSPasteboard.general
    #endif

    static let setup: String = {
        let v = ProcessInfo.processInfo.operatingSystemVersion, displays = NSScreen.screens.count
        var arm: Int32 = 0, size = MemoryLayout<Int32>.size
        sysctlbyname("hw.optional.arm64", &arm, &size, nil, 0)
        return "Sash \(Bundle.main.object(forInfoDictionaryKey: "CFBundleShortVersionString") as? String ?? "dev"), macOS \(v.majorVersion).\(v.minorVersion).\(v.patchVersion), \(arm == 1 ? "Apple silicon" : "Intel"), \(displays) display\(displays == 1 ? "" : "s")"
    }()

    var canSend: Bool { stage == .writing && !form.isEmpty && form.tooLongBy == 0 }

    // MARK: Pictures

    enum Source { case file(URL), data(Data) }

    /// Pictures on a pasteboard, from a paste or a drop. Copied text wins over a picture of it.
    static func pictures(on board: NSPasteboard) -> [Source] {
        let files = board.readObjects(forClasses: [NSURL.self], options: [.urlReadingFileURLsOnly: true, .urlReadingContentsConformToTypes: [UTType.image.identifier]]) as? [URL] ?? []
        if !files.isEmpty { return files.map(Source.file) }
        guard board.string(forType: .string) == nil, let d = board.data(forType: .png) ?? board.data(forType: .tiff) else { return [] }
        return [.data(d)]
    }

    func add(_ sources: [Source]) {
        guard stage == .writing, !sources.isEmpty else { return }
        let room = Feedback.mostPictures - pictures.count
        trouble = sources.count > room ? "\(Feedback.mostPictures) pictures is the most you can send." : nil
        guard room > 0 else { return }
        DispatchQueue.global(qos: .userInitiated).async {
            let made = sources.prefix(room).map(Self.shrink)
            DispatchQueue.main.async {
                self.pictures = Array((self.pictures + made.compactMap { $0 }).prefix(Feedback.mostPictures))
                if made.contains(where: { $0 == nil }) { self.trouble = "That picture could not be read." }
            }
        }
    }

    /// Draws the picture again as a JPEG small enough to send. The copy has no place, camera or file name in it.
    private static func shrink(_ s: Source) -> Picture? {
        let source = switch s { case .file(let u): CGImageSourceCreateWithURL(u as CFURL, nil); case .data(let d): CGImageSourceCreateWithData(d as CFData, nil) }
        guard let source else { return nil }
        for (side, quality) in [(2400, 0.84), (2000, 0.72), (1500, 0.6), (1000, 0.5)] {
            let options = [kCGImageSourceCreateThumbnailFromImageAlways: true, kCGImageSourceCreateThumbnailWithTransform: true, kCGImageSourceThumbnailMaxPixelSize: side] as CFDictionary
            guard let i = CGImageSourceCreateThumbnailAtIndex(source, 0, options),
                  let g = CGContext(data: nil, width: i.width, height: i.height, bitsPerComponent: 8, bytesPerRow: 0, space: CGColorSpace(name: CGColorSpace.sRGB)!, bitmapInfo: CGImageAlphaInfo.noneSkipLast.rawValue) else { return nil }
            let all = CGRect(x: 0, y: 0, width: i.width, height: i.height), out = NSMutableData()
            g.setFillColor(.white); g.fill(all); g.draw(i, in: all)
            guard let flat = g.makeImage(), let to = CGImageDestinationCreateWithData(out, UTType.jpeg.identifier as CFString, 1, nil) else { return nil }
            CGImageDestinationAddImage(to, flat, [kCGImageDestinationLossyCompressionQuality: quality] as CFDictionary)
            guard CGImageDestinationFinalize(to) else { return nil }
            if out.length <= Feedback.pictureRoom {
                let small = CGImageSourceCreateWithData(out, nil).flatMap { CGImageSourceCreateThumbnailAtIndex($0, 0, [kCGImageSourceCreateThumbnailFromImageAlways: true, kCGImageSourceThumbnailMaxPixelSize: 260] as CFDictionary) }
                return Picture(data: out as Data, image: NSImage(cgImage: small ?? flat, size: .zero))
            }
        }
        return nil
    }

    #if DEBUG
    /// Fills the form in for a picture of it.
    func pretend(sent: Bool) {
        form.message = "When I press ⌃⌥→ quickly, the row stops for a moment on the third window."; form.email = "robin@example.com"
        pictures = ["day-back", "day-mid"].compactMap(Art.picture).map { Picture(data: Data(), image: NSImage(cgImage: $0, size: .zero)) }
        trouble = "You are offline. Your message is still here."
        if sent { stage = .sent }
    }
    #endif

    // MARK: Sending

    func send() {
        guard canSend, let relay = Self.relay else { return }
        guard form.emailLooksRight else { trouble = "Check the email address, or leave it empty."; return }
        var f = form
        f.about = tellsSetup ? Self.setup : ""; f.pictures = pictures.map(\.data)
        let boundary = "sash-\(UUID().uuidString)"
        var r = URLRequest(url: relay, timeoutInterval: 45)
        r.httpMethod = "POST"; r.setValue("multipart/form-data; boundary=\(boundary)", forHTTPHeaderField: "Content-Type"); r.setValue("Sash", forHTTPHeaderField: "User-Agent")
        stage = .sending; trouble = nil
        // Leaves no cookies or cache behind.
        let session = URLSession(configuration: .ephemeral)
        session.uploadTask(with: r, from: f.body(boundary: boundary)) { data, response, error in
            let code = (response as? HTTPURLResponse)?.statusCode ?? 0
            let says = data.flatMap { try? JSONSerialization.jsonObject(with: $0) as? [String: Any] }?["error"] as? String
            DispatchQueue.main.async {
                if code == 200 { self.stage = .sent; self.pictures = []; return }
                self.stage = .writing
                self.trouble = (error as? URLError)?.code == .notConnectedToInternet ? "You are offline. Your message is still here." : says ?? "The message did not get through. Try again in a moment."
            }
        }.resume()
        session.finishTasksAndInvalidate()
    }
}

// MARK: The window

/// Holds the form, and takes pictures that are pasted or dropped anywhere on it.
final class FeedbackWindow: NSWindow {
    let draft: FeedbackDraft

    init(_ d: FeedbackDraft) {
        draft = d
        super.init(contentRect: NSRect(origin: .zero, size: FeedbackView.size), styleMask: [.titled, .closable, .fullSizeContentView], backing: .buffered, defer: false)
        title = "Send feedback"; titleVisibility = .hidden; titlebarAppearsTransparent = true; isReleasedWhenClosed = false
        let drop = DropArea(frame: NSRect(origin: .zero, size: FeedbackView.size)), host = NSHostingView(rootView: FeedbackView(draft: d) { [weak self] in self?.close() })
        drop.draft = d
        host.sizingOptions = []; host.frame = drop.bounds; host.autoresizingMask = [.width, .height]
        drop.addSubview(host); contentView = drop
        center()
    }

    #if DEBUG
    /// Uses the form the way a person would, with a clipboard of its own: `type WORDS`, `email TEXT`, `paste|copied|mixed FILE`, `send`.
    func pretend(_ w: [String]) -> String {
        let box = firstResponder as? NSTextView, b = NSPasteboard(name: .init("sash-test")), file = URL(fileURLWithPath: w.last ?? "")
        FeedbackDraft.clipboard = b; b.clearContents()
        switch w.first {
        case "type": box?.insertText(w.dropFirst().joined(separator: " "), replacementRange: NSRange(location: NSNotFound, length: 0))
        case "email": draft.form.email = w.last!
        case "paste", "copied", "mixed":
            if w[0] == "copied" { b.writeObjects([file as NSURL]) } else { b.setData(try? Data(contentsOf: file), forType: .png) }
            if w[0] == "mixed" { b.setString("words", forType: .string) }
            let item = NSMenuItem(title: "", action: #selector(NSText.paste(_:)), keyEquivalent: "")
            guard !FeedbackDraft.pictures(on: b).isEmpty else { return "no pictures, so text is pasted\n" }
            guard let box, box.validateUserInterfaceItem(item) else { return "paste is off\n" }
            box.paste(nil)
        case "send": draft.send()
        default: break
        }
        return "\(draft.stage) [\(draft.form.message)] \(draft.pictures.map { "\($0.data.count / 1000)K" }) \(draft.trouble ?? "-")\n"
    }
    #endif

    @objc func paste(_: Any?) { draft.add(FeedbackDraft.pictures(on: FeedbackDraft.clipboard)) }
    override func cancelOperation(_: Any?) { close() }

    private final class DropArea: NSView {
        weak var draft: FeedbackDraft?
        override init(frame: NSRect) { super.init(frame: frame); registerForDraggedTypes([.fileURL, .png, .tiff]) }
        required init?(coder: NSCoder) { nil }
        override func draggingEntered(_ d: NSDraggingInfo) -> NSDragOperation { FeedbackDraft.pictures(on: d.draggingPasteboard).isEmpty ? [] : .copy }
        override func performDragOperation(_ d: NSDraggingInfo) -> Bool { draft?.add(FeedbackDraft.pictures(on: d.draggingPasteboard)); return true }
    }
}

struct FeedbackView: View {
    @ObservedObject var draft: FeedbackDraft
    var close: () -> Void
    static let size = NSSize(width: 520, height: 660)

    @FocusState private var emailOn: Bool
    @State private var writing = false
    @Environment(\.accessibilityReduceMotion) private var still

    var body: some View {
        Group {
            if draft.stage == .sent { sent.transition(.opacity) } else {
                VStack(spacing: 0) { top; form }
            }
        }
        .frame(width: Self.size.width, height: Self.size.height)
        .background(Color.page).tint(.brandText).ignoresSafeArea()
        .animation(still ? nil : .easeOut(duration: 0.35), value: draft.stage == .sent)
    }

    private var top: some View {
        ZStack(alignment: .top) {
            Scenery(cable: 0.52, cabins: "bd", scale: 0.25, speed: 13, mid: 0.36, front: 0.15, deep: 1.25)
            VStack(spacing: 1) {
                Heading("Tell us", em: "how it goes", size: 33)
                Text("It goes straight to the people who make Sash.").font(.system(size: 13.5))
            }.foregroundStyle(.white).padding(.top, 22)
        }.frame(height: 164).clipped()
    }

    private var form: some View {
        VStack(alignment: .leading, spacing: 16) {
            HStack(spacing: 8) {
                ForEach(Feedback.Kind.allCases, id: \.self) { k in
                    Button { draft.form.kind = k } label: { HStack(spacing: 7) { Glyph(k.glyph, size: 16); Text(k.name) } }
                        .buttonStyle(Choice(on: draft.form.kind == k)).accessibilityAddTraits(draft.form.kind == k ? .isSelected : [])
                }
            }.frame(maxWidth: .infinity).accessibilityElement(children: .contain).accessibilityLabel("What is it about?")

            field(on: writing) {
                MessageBox(text: $draft.form.message, focused: $writing, label: draft.form.kind.asks) { draft.add($0) }
                    .overlay(alignment: .topLeading) {
                        if draft.form.message.isEmpty { Text(draft.form.kind.asks).font(.system(size: 14)).foregroundStyle(.secondary).padding(EdgeInsets(top: 11, leading: 13, bottom: 0, trailing: 13)).allowsHitTesting(false).accessibilityHidden(true) }
                    }
                    .overlay(alignment: .bottomTrailing) {
                        if draft.form.tooLongBy > 0 { Text("\(draft.form.tooLongBy) too many").font(.system(size: 11.5, weight: .medium)).foregroundStyle(Color.brandWarning).padding(.horizontal, 8).padding(.vertical, 3).background(Capsule().fill(Color.tile)).padding(6) }
                    }
            }.frame(maxHeight: .infinity)

            pictures

            VStack(alignment: .leading, spacing: 6) {
                field(on: emailOn) {
                    TextField("Email", text: $draft.form.email, prompt: Text("Your email")).labelsHidden().textFieldStyle(.plain).font(.system(size: 14)).focused($emailOn)
                        .textContentType(.emailAddress).padding(.horizontal, 13).frame(height: 38)
                }
                Text("Only if you would like a reply.").font(.system(size: 12)).foregroundStyle(.secondary).padding(.leading, 13)
            }

            Toggle(isOn: $draft.tellsSetup) {
                VStack(alignment: .leading, spacing: 1) { Text("Include my setup").font(.system(size: 13)); Text(FeedbackDraft.setup).font(.system(size: 12)).foregroundStyle(.secondary) }.padding(.leading, 3)
            }.toggleStyle(.checkbox).padding(.leading, 4)

            HStack(spacing: 10) {
                Group {
                    if let t = draft.trouble { HStack(spacing: 7) { Glyph(.notice, size: 17, lit: .brandWarning); Text(t).fixedSize(horizontal: false, vertical: true) }.foregroundStyle(Color.brandWarning) }
                    else { Text("Only what you see here is sent.").foregroundStyle(.secondary) }
                }.font(.system(size: 12.5)).frame(maxWidth: .infinity, alignment: .leading)
                Button { draft.send() } label: {
                    HStack(spacing: 8) { if draft.stage == .sending { ProgressView().controlSize(.small).colorScheme(.dark) }; Text(draft.stage == .sending ? "Sending" : "Send feedback") }
                }.buttonStyle(Pill()).keyboardShortcut(.return, modifiers: .command).disabled(!draft.canSend).help("⌘ Return")
            }.frame(height: 40)
        }
        .disabled(draft.stage == .sending)
        .padding(EdgeInsets(top: 18, leading: 24, bottom: 20, trailing: 24))
    }

    /// Each picture hangs as a small window. The dashed one adds more.
    private var pictures: some View {
        HStack(spacing: 10) {
            ForEach(draft.pictures) { p in
                Image(nsImage: p.image).resizable().scaledToFill().frame(width: 88, height: 62).clipShape(RoundedRectangle(cornerRadius: 11, style: .continuous))
                    .overlay(RoundedRectangle(cornerRadius: 11, style: .continuous).strokeBorder(Color.outline, lineWidth: 2))
                    .accessibilityLabel("Picture")
                    .overlay(alignment: .topTrailing) {
                        Button { draft.pictures.removeAll { $0.id == p.id }; draft.trouble = nil } label: {
                            Glyph(.close, size: 9, lit: nil).foregroundStyle(.white).frame(width: 20, height: 20).background(Circle().fill(Color.outline)).overlay(Circle().strokeBorder(.white, lineWidth: 1.5)).contentShape(Circle())
                        }.buttonStyle(.plain).offset(x: 7, y: -7).accessibilityLabel("Remove picture")
                    }.transition(still ? .opacity : .scale(scale: 0.8).combined(with: .opacity))
            }
            if draft.pictures.count < Feedback.mostPictures { AddPictures(alone: draft.pictures.isEmpty, action: choose) }
        }.frame(height: 62).animation(still ? nil : .spring(response: 0.32, dampingFraction: 0.8), value: draft.pictures.map(\.id))
    }

    private struct AddPictures: View {
        var alone: Bool, action: () -> Void
        @State private var over = false
        var body: some View {
            Button(action: action) {
                HStack(spacing: 10) {
                    Glyph(.picture, size: 21)
                    if alone { VStack(alignment: .leading, spacing: 1) { Text("Add pictures").font(.system(size: 13.5, weight: .medium)); Text("Choose, drop or paste up to \(Feedback.mostPictures).").font(.system(size: 12)).foregroundStyle(.secondary) } }
                    else { Text("Add another").font(.system(size: 13, weight: .medium)) }
                }
                .frame(maxWidth: .infinity, maxHeight: .infinity)
                .background(RoundedRectangle(cornerRadius: 12, style: .continuous).fill(Color.tile.opacity(over ? 1 : 0.5)))
                .overlay(RoundedRectangle(cornerRadius: 12, style: .continuous).strokeBorder(.primary.opacity(over ? 0.4 : 0.22), style: StrokeStyle(lineWidth: 1.2, dash: [5, 4])))
                .contentShape(Rectangle())
            }.buttonStyle(.plain).onHover { over = $0 }
        }
    }

    private func field<V: View>(on: Bool, @ViewBuilder _ content: () -> V) -> some View {
        let shape = RoundedRectangle(cornerRadius: 12, style: .continuous)
        return content().background(shape.fill(Color.tile)).clipShape(shape).overlay(shape.strokeBorder(on ? AnyShapeStyle(Color.brandText) : AnyShapeStyle(.primary.opacity(0.14)), lineWidth: on ? 1.6 : 1))
    }

    private var sent: some View {
        ZStack(alignment: .top) {
            Scenery(cable: 0.56, cabins: "cea", scale: 0.56, speed: 40, towers: true, mid: 0.25, front: 0.14, deep: 1.25)
            VStack(spacing: 10) {
                Heading("Thank", em: "you", size: 50)
                Text(draft.form.email.isEmpty ? "Your message has arrived." : "Your message has arrived.\nIf we have an answer or a question, we will email you.").font(.system(size: 15)).lineSpacing(3)
                Button("Done", action: close).buttonStyle(Pill(kind: .light)).keyboardShortcut(.defaultAction).padding(.top, 10)
            }.foregroundStyle(.white).multilineTextAlignment(.center).padding(.top, 78)
        }
    }

    private func choose() {
        let p = NSOpenPanel()
        p.allowedContentTypes = [.image]; p.allowsMultipleSelection = true; p.message = "Choose up to \(Feedback.mostPictures - draft.pictures.count) pictures."; p.prompt = "Add"
        let done = { (r: NSApplication.ModalResponse) in if r == .OK { draft.add(p.urls.map(FeedbackDraft.Source.file)) } }
        if let w = NSApp.keyWindow as? FeedbackWindow { p.beginSheetModal(for: w, completionHandler: done) } else { done(p.runModal()) }
    }
}

private extension Feedback.Kind {
    var name: String { switch self { case .problem: "Problem"; case .idea: "Idea"; case .other: "Something else" } }
    var glyph: Glyph.Name { switch self { case .problem: .notice; case .idea: .open; case .other: .chat } }
    var asks: String {
        switch self {
        case .problem: "What happened, and what were you doing just before?"
        case .idea: "What would you like Sash to do?"
        case .other: "What is on your mind?"
        }
    }
}

/// The website's chips: they turn ink when chosen.
private struct Choice: ButtonStyle {
    var on: Bool
    @Environment(\.colorScheme) private var scheme
    @Environment(\.accessibilityReduceMotion) private var still
    func makeBody(configuration c: Configuration) -> some View {
        let dark = scheme == .dark
        c.label.font(.system(size: 13.5, weight: .medium)).foregroundStyle(on ? (dark ? Color.ink : .white) : .primary)
            .padding(.horizontal, 14).frame(height: 34)
            .background(Capsule().fill(on ? (dark ? .white : .ink) : Color.tile)).overlay(Capsule().strokeBorder(.primary.opacity(on ? 0 : 0.14)))
            .contentShape(Capsule()).scaleEffect(c.isPressed && !still ? 0.96 : 1).animation(.spring(response: 0.28, dampingFraction: 0.6), value: c.isPressed)
    }
}

/// A plain text box. SwiftUI's own takes a dropped picture as its file name, so this one hands pictures over instead.
private struct MessageBox: NSViewRepresentable {
    @Binding var text: String
    @Binding var focused: Bool
    var label: String
    var onPictures: ([FeedbackDraft.Source]) -> Void

    func makeCoordinator() -> Coordinator { Coordinator(self) }

    func makeNSView(context: Context) -> NSScrollView {
        let t = Box(frame: .zero), s = NSScrollView()
        t.delegate = context.coordinator
        t.isRichText = false; t.importsGraphics = false; t.allowsUndo = true; t.drawsBackground = false
        t.font = .systemFont(ofSize: 14); t.textColor = .labelColor; t.insertionPointColor = Brand.text
        t.textContainerInset = NSSize(width: 8, height: 11); t.isVerticallyResizable = true; t.autoresizingMask = [.width]; t.textContainer?.widthTracksTextView = true
        s.documentView = t; s.drawsBackground = false; s.hasVerticalScroller = true; s.autohidesScrollers = true; s.scrollerStyle = .overlay
        DispatchQueue.main.async { t.window?.makeFirstResponder(t) }
        return s
    }

    func updateNSView(_ s: NSScrollView, context: Context) {
        context.coordinator.box = self
        guard let t = s.documentView as? Box else { return }
        if t.string != text { t.string = text }
        t.isEditable = context.environment.isEnabled
        t.onPictures = onPictures; t.onFocus = { on in DispatchQueue.main.async { focused = on } }
        t.setAccessibilityLabel(label)
    }

    final class Coordinator: NSObject, NSTextViewDelegate {
        var box: MessageBox
        init(_ b: MessageBox) { box = b }
        func textDidChange(_ n: Notification) { if let t = n.object as? NSTextView { box.text = t.string } }
        /// Tab goes to the next field, as in every other form.
        func textView(_ t: NSTextView, doCommandBy s: Selector) -> Bool {
            switch s {
            case #selector(NSResponder.insertTab): t.window?.selectNextKeyView(nil)
            case #selector(NSResponder.insertBacktab): t.window?.selectPreviousKeyView(nil)
            case #selector(NSResponder.cancelOperation): t.window?.close()
            default: return false
            }
            return true
        }
    }

    final class Box: NSTextView {
        var onPictures: (([FeedbackDraft.Source]) -> Void)?
        var onFocus: ((Bool) -> Void)?
        private func take(_ b: NSPasteboard) -> Bool { let p = FeedbackDraft.pictures(on: b); if !p.isEmpty { onPictures?(p) }; return !p.isEmpty }

        override var acceptableDragTypes: [NSPasteboard.PasteboardType] { super.acceptableDragTypes + [.fileURL, .png, .tiff] }
        override func draggingEntered(_ d: NSDraggingInfo) -> NSDragOperation { FeedbackDraft.pictures(on: d.draggingPasteboard).isEmpty ? super.draggingEntered(d) : .copy }
        override func draggingUpdated(_ d: NSDraggingInfo) -> NSDragOperation { FeedbackDraft.pictures(on: d.draggingPasteboard).isEmpty ? super.draggingUpdated(d) : .copy }
        override func performDragOperation(_ d: NSDraggingInfo) -> Bool { take(d.draggingPasteboard) || super.performDragOperation(d) }
        override func paste(_ s: Any?) { if !take(FeedbackDraft.clipboard) { super.paste(s) } }
        override func validateUserInterfaceItem(_ i: NSValidatedUserInterfaceItem) -> Bool { i.action == #selector(paste(_:)) && !FeedbackDraft.pictures(on: FeedbackDraft.clipboard).isEmpty ? isEditable : super.validateUserInterfaceItem(i) }
        override func becomeFirstResponder() -> Bool { let ok = super.becomeFirstResponder(); if ok { onFocus?(true) }; return ok }
        override func resignFirstResponder() -> Bool { let ok = super.resignFirstResponder(); if ok { onFocus?(false) }; return ok }
    }
}
