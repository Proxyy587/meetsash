import Foundation

public enum CenterMode: String, CaseIterable, Sendable {
    case never, onOverflow = "on-overflow", always
}

public enum AppRule: String, CaseIterable, Sendable {
    /// Always put this app's windows on the strip, even odd ones.
    case manage
    /// Leave windows floating, but still remember them for focus.
    case float
    /// Pretend the app does not exist.
    case ignore
}

public struct LayoutOptions: Equatable, Sendable {
    public var gapInner = 8.0
    public var gapOuter = 8.0
    public var sliver = 5.0
    public var presets: [Double] = [0.25, 1.0 / 3, 0.5, 2.0 / 3, 0.75, 1.0]
    /// 0 keeps the size a window opened at.
    public var defaultWidth = 0.0
    public var center: CenterMode = .onOverflow
    /// When every column fits on screen, put the row in the middle instead of on the left.
    public var centerWhenFits = true
    public var tabBarHeight = 30.0
    public init() {}
}
