import AppKit
import SashCore
import SwiftUI

/// Sash's colours, in one place. Vermilion marks what is focused or on. Marigold only ever means "look at this".
enum Brand {
    static let vermilion = NSColor(hex: "#F2452D")!
    /// One step darker, so white text on it stays readable.
    static let vermilionDeep = NSColor(hex: "#C8301A")!
    static let marigold = NSColor(hex: "#FFB52E")!
    static let ink = NSColor(hex: "#10131A")!
    static let slate = NSColor(hex: "#5B6472")!
    static let mist = NSColor(hex: "#EEF1F5")!
    static let surface = NSColor(hex: "#171B24")!

    /// Vermilion for text and controls: the darker step on light backgrounds, where the bright one is hard to read.
    static let text = adaptive(light: vermilionDeep, dark: vermilion)
    static let warning = adaptive(light: NSColor(hex: "#A86400")!, dark: marigold)
    /// Unselected shapes in the board.
    static let quiet = adaptive(light: slate.withAlphaComponent(0.28), dark: mist.withAlphaComponent(0.2))
    static let boardWash = adaptive(light: mist.withAlphaComponent(0.55), dark: surface.withAlphaComponent(0.6))

    static let repository = URL(string: "https://github.com/Proxyy587/meetsash")!

    private static func adaptive(light: NSColor, dark: NSColor) -> NSColor {
        NSColor(name: nil) { $0.bestMatch(from: [.aqua, .darkAqua]) == .darkAqua ? dark : light }
    }
}

extension Color {
    static let vermilion = Color(nsColor: Brand.vermilion)
    static let vermilionDeep = Color(nsColor: Brand.vermilionDeep)
    static let brandText = Color(nsColor: Brand.text)
    static let brandWarning = Color(nsColor: Brand.warning)
}

/// One shortcut, drawn as key caps and read out in words.
struct KeyCaps: View {
    var chord: Chord
    var body: some View {
        HStack(spacing: 3) {
            ForEach(Array(chord.caps.enumerated()), id: \.offset) { _, k in
                Text(k).font(.system(size: 12, weight: .medium)).frame(minWidth: 13)
                    .padding(.horizontal, 5).padding(.vertical, 2.5)
                    .background(RoundedRectangle(cornerRadius: 5).fill(.primary.opacity(0.07)))
                    .overlay(RoundedRectangle(cornerRadius: 5).strokeBorder(.primary.opacity(0.1)))
            }
        }
        .accessibilityElement(children: .ignore).accessibilityLabel(chord.spoken)
    }
}
