import Foundation

/// A version such as 1.2.0, or v1.2.0 as in a tag. Anything else is not a version, so it is never taken for an update.
public struct Version: Comparable, CustomStringConvertible, Sendable {
    let parts: [Int]

    public init?(_ s: String) {
        let numbers = (s.hasPrefix("v") ? String(s.dropFirst()) : s).split(separator: ".", omittingEmptySubsequences: false)
        parts = numbers.compactMap { $0.allSatisfy { ("0"..."9").contains($0) } ? Int($0) : nil }
        guard parts.count == 3, numbers.count == 3 else { return nil }
    }

    public var description: String { parts.map(String.init).joined(separator: ".") }
    public static func < (a: Version, b: Version) -> Bool { a.parts.lexicographicallyPrecedes(b.parts) }
}
