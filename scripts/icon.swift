// Draws the app icon: a strip of windows worn as a sash, running shoulder to hip, with the focused window lit.
//   swiftc -o icon scripts/icon.swift && ./icon Sash.iconset
// Works on a 1024 grid with y pointing down, the same numbers as brand/icon.svg.
import AppKit
let out = CommandLine.arguments[1]
try? FileManager.default.createDirectory(atPath: out, withIntermediateDirectories: true)

func c(_ h: Int, _ a: Double = 1) -> CGColor {
    CGColor(srgbRed: Double(h >> 16) / 255, green: Double(h >> 8 & 255) / 255, blue: Double(h & 255) / 255, alpha: a)
}

/// The macOS rounded square, with corners that ease in instead of starting abruptly.
func tile(_ inset: Double) -> CGPath {
    let lo = inset, hi = 1024 - inset, r = (hi - lo) * 0.225, p = CGMutablePath()
    let ease: [(Double, Double)] = [(1.52866, 0), (1.08849, 0), (0.86841, 0), (0.63149, 0.07491), (0.37282, 0.16906),
                                    (0.16906, 0.37282), (0.07491, 0.63149), (0, 0.86841), (0, 1.08849), (0, 1.52866)]
    for corner in 0..<4 {   // top right, bottom right, bottom left, top left
        let right = corner < 2, bottom = corner == 1 || corner == 2
        let q = (corner % 2 == 0 ? ease : ease.reversed()).map { CGPoint(x: right ? hi - $0.0 * r : lo + $0.0 * r, y: bottom ? hi - $0.1 * r : lo + $0.1 * r) }
        if corner == 0 { p.move(to: q[0]) } else { p.addLine(to: q[0]) }
        for i in [1, 4, 7] { p.addCurve(to: q[i + 2], control1: q[i], control2: q[i + 1]) }
    }
    p.closeSubpath()
    return p
}

let slope = 0.62, height = 440.0
/// One window on the sash: upright sides, top and bottom following the slope through the centre.
func pane(_ x: Double, _ w: Double) -> CGPath {
    func y(_ x: Double) -> Double { 512 + (x - 512) * slope }
    let v = [CGPoint(x: x, y: y(x) - height / 2), CGPoint(x: x + w, y: y(x + w) - height / 2),
             CGPoint(x: x + w, y: y(x + w) + height / 2), CGPoint(x: x, y: y(x) + height / 2)]
    let p = CGMutablePath()
    p.move(to: CGPoint(x: x, y: y(x)))
    for i in 0..<4 { p.addArc(tangent1End: v[i], tangent2End: v[(i + 1) % 4], radius: 44) }
    p.closeSubpath()
    return p
}

func draw(_ px: Int) -> Data {
    let k = Double(px) / 1024, space = CGColorSpace(name: CGColorSpace.sRGB)!
    let g = CGContext(data: nil, width: px, height: px, bitsPerComponent: 8, bytesPerRow: 0, space: space, bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue)!
    g.translateBy(x: 0, y: Double(px)); g.scaleBy(x: k, y: -k)
    func fill(_ p: CGPath, _ top: Int, _ bottom: Int, shadow: (y: Double, blur: Double, alpha: Double)? = nil) {
        if let s = shadow {
            g.saveGState()
            g.setShadow(offset: CGSize(width: 0, height: -s.y * k), blur: s.blur * k, color: c(0, s.alpha))
            g.addPath(p); g.setFillColor(c(bottom)); g.fillPath()
            g.restoreGState()
        }
        g.saveGState(); g.addPath(p); g.clip()
        let b = p.boundingBox
        g.drawLinearGradient(CGGradient(colorsSpace: space, colors: [c(top), c(bottom)] as CFArray, locations: nil)!,
                             start: CGPoint(x: 0, y: b.minY), end: CGPoint(x: 0, y: b.maxY), options: [])
        g.restoreGState()
    }

    // Edges land on whole pixels at every size. The tiny ones trade margin and detail for a gap you can see.
    let tiny = px <= 32
    let (inset, width, gap) = px <= 16 ? (64.0, 384.0, 64.0) : tiny ? (96, 320, 32) : (100, 352, 32)
    let body = tile(inset), left = 512 - width / 2
    fill(body, 0x2A3140, 0x10131A, shadow: (10, 28, 0.32))
    g.addPath(body); g.clip()
    let lift = tiny ? nil : (y: 14.0, blur: 36.0, alpha: 0.38)
    fill(pane(left - gap - width, width), 0xFB5238, 0xE93A20, shadow: lift)
    fill(pane(left + width + gap, width), 0xFB5238, 0xE93A20, shadow: lift)
    fill(pane(left, width), 0xFFFFFF, 0xE6EAF0, shadow: lift)
    if !tiny {
        // The title bar: one stroke that follows the slope.
        func bar(_ x: Double) -> CGPoint { CGPoint(x: x, y: 512 + (x - 512) * slope - height / 2 + 76) }
        g.setStrokeColor(c(0xF2452D)); g.setLineWidth(30); g.setLineCap(.round)
        g.strokeLineSegments(between: [bar(left + 62), bar(left + 176)])
        // A hairline of light along the top edge keeps the dark tile readable on a dark Dock.
        g.addPath(body); g.setLineWidth(6); g.replacePathWithStrokedPath(); g.clip()
        g.drawLinearGradient(CGGradient(colorsSpace: space, colors: [c(0xFFFFFF, 0.28), c(0xFFFFFF, 0.05)] as CFArray, locations: nil)!,
                             start: CGPoint(x: 0, y: 100), end: CGPoint(x: 0, y: 500), options: .drawsAfterEndLocation)
    }
    return NSBitmapImageRep(cgImage: g.makeImage()!).representation(using: .png, properties: [:])!
}

for s in [16, 32, 128, 256, 512] {
    for k in [1, 2] {
        try! draw(s * k).write(to: URL(fileURLWithPath: "\(out)/icon_\(s)x\(s)\(k == 2 ? "@2x" : "").png"))
    }
}
