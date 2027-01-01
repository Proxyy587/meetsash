import Foundation

public typealias WindowID = UInt32

/// Screen-space rectangle with a top-left origin, the same space Accessibility uses.
public struct Rect: Equatable, Hashable, Codable, Sendable {
    public var x, y, w, h: Double
    public init(_ x: Double, _ y: Double, _ w: Double, _ h: Double) {
        self.x = x; self.y = y; self.w = w; self.h = h
    }
    public var maxX: Double { x + w }
    public var maxY: Double { y + h }
    public var midX: Double { x + w / 2 }
    public var midY: Double { y + h / 2 }
    public func contains(_ px: Double, _ py: Double) -> Bool { px >= x && px < maxX && py >= y && py < maxY }
    public func intersects(_ o: Rect) -> Bool { x < o.maxX && o.x < maxX && y < o.maxY && o.y < maxY }
    public func isClose(to o: Rect, tolerance t: Double) -> Bool {
        abs(x - o.x) <= t && abs(y - o.y) <= t && abs(w - o.w) <= t && abs(h - o.h) <= t
    }
}

public enum Direction: String, CaseIterable, Sendable { case west, east, north, south }

/// Damped spring stepped with the exact solution, so it is stable at any frame rate.
public struct Spring: Sendable {
    public var value: Double
    public var velocity: Double = 0
    public var target: Double
    private var acceleration = 0.0
    private enum Glide: Sendable { case off, planned, left(Double) }
    private var plan = Glide.off

    public init(_ value: Double) { self.value = value; self.target = value }

    public var isSettled: Bool {
        if case .off = plan { return abs(value - target) < 0.5 && abs(velocity) < 8 }
        return false
    }

    public mutating func jump(to v: Double) { value = v; target = v; velocity = 0; acceleration = 0; plan = .off }

    /// Heads for a new target with a prompt start and a soft stop, carrying on smoothly from any motion under way.
    public mutating func glide(to t: Double) { target = t; plan = .planned }

    /// Lets go at a speed, as a finger does. The spring then brings it to rest.
    public mutating func fling(to t: Double, velocity v: Double) { target = t; velocity = v; acceleration = 0; plan = .off }

    /// Follows the smoothest path that ends at rest on the target when the time is up.
    private mutating func follow(_ dt: Double, left: Double) {
        guard dt < left - 1e-6 else { return jump(to: target) }
        let s = dt / left, e = value - target, v = velocity * left, a = acceleration * left * left
        let c3 = -10 * e - 6 * v - 1.5 * a, c4 = 15 * e + 8 * v + 1.5 * a, c5 = -6 * e - 3 * v - 0.5 * a
        value = target + e + s * (v + s * (a / 2 + s * (c3 + s * (c4 + s * c5))))
        velocity = (v + s * (a + s * (3 * c3 + s * (4 * c4 + s * 5 * c5)))) / left
        acceleration = (a + s * (6 * c3 + s * (12 * c4 + s * 20 * c5))) / (left * left)
        plan = .left(left - dt)
    }

    /// `duration` is roughly how long the move takes to look finished.
    @discardableResult
    public mutating func step(dt: Double, duration: Double) -> Double {
        guard duration > 0.01 else { jump(to: target); return value }
        switch plan {
        case .planned:
            // From rest, get going at once: a quarter of the way in the first fifth of the time. Easing in feels like lag.
            if abs(velocity) < 1 { acceleration = 20 * (target - value) / (duration * duration) }
            follow(dt, left: duration); return value
        case .left(let t): follow(dt, left: t); return value
        case .off: break
        }
        let omega = 6.6 / duration
        let d = value - target
        let c = velocity + omega * d
        let e = exp(-omega * dt)
        value = target + (d + c * dt) * e
        velocity = (velocity - omega * c * dt) * e
        if isSettled { jump(to: target) }
        return value
    }
}
