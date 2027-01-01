// Saves a local page as a picture: swift snap.swift page.html out.png [width height]
import AppKit; import WebKit
let a = CommandLine.arguments, page = URL(fileURLWithPath: a[1]), size = NSSize(width: a.count > 4 ? Double(a[3])! : 1600, height: a.count > 4 ? Double(a[4])! : 900)
NSApplication.shared.setActivationPolicy(.prohibited)
let web = WKWebView(frame: NSRect(origin: .zero, size: size))
final class Done: NSObject, WKNavigationDelegate {
    func webView(_ w: WKWebView, didFinish _: WKNavigation!) {
        DispatchQueue.main.asyncAfter(deadline: .now() + 1.2) {   // fonts and pictures
            let c = WKSnapshotConfiguration(); c.snapshotWidth = NSNumber(value: size.width * 2 / (NSScreen.main?.backingScaleFactor ?? 2))
            w.takeSnapshot(with: c) { image, error in
                guard let t = image?.tiffRepresentation, let r = NSBitmapImageRep(data: t) else { print(error as Any); exit(1) }
                try! r.representation(using: .png, properties: [:])!.write(to: URL(fileURLWithPath: a[2])); print(r.pixelsWide, "x", r.pixelsHigh); exit(0)
            }
        }
    }
}
let done = Done(); web.navigationDelegate = done
web.loadFileURL(page, allowingReadAccessTo: URL(fileURLWithPath: "/"))
NSApplication.shared.run()
