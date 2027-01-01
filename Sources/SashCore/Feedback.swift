import Foundation

/// What the feedback window sends, and nothing else. The rules match web/server/feedback.mjs.
public struct Feedback {
    public enum Kind: String, CaseIterable { case problem, idea, other }

    public static let longest = 3500, mostPictures = 3
    /// Room for each JPEG, so three of them fit through the relay.
    public static let pictureRoom = 1_300_000

    public var kind = Kind.problem, message = "", email = "", about = ""
    public var pictures: [Data] = []
    public init() {}

    private var words: String { message.trimmingCharacters(in: .whitespacesAndNewlines) }
    private var address: String { email.trimmingCharacters(in: .whitespacesAndNewlines) }

    public var isEmpty: Bool { words.isEmpty }
    /// How many characters have to go. The relay counts the same way.
    public var tooLongBy: Int { max(0, words.utf16.count - Self.longest) }
    /// An email is a choice, but a mistyped one would leave someone waiting for a reply.
    public var emailLooksRight: Bool { address.isEmpty || (address.utf16.count <= 254 && address.range(of: #"^[^\s@]+@[^\s@]+\.[^\s@]+$"#, options: .regularExpression) != nil) }

    /// A form, the way a browser would send it.
    public func body(boundary: String) -> Data {
        var d = Data()
        func part(_ head: String, _ content: Data) { d += Data("--\(boundary)\r\nContent-Disposition: form-data; \(head)\r\n\r\n".utf8) + content + Data("\r\n".utf8) }
        for (name, value) in [("kind", kind.rawValue), ("message", words), ("email", address), ("about", about)] where !value.isEmpty { part("name=\"\(name)\"", Data(value.utf8)) }
        for (i, p) in pictures.prefix(Self.mostPictures).enumerated() { part("name=\"picture\"; filename=\"\(i + 1).jpg\"\r\nContent-Type: image/jpeg", p) }
        return d + Data("--\(boundary)--\r\n".utf8)
    }
}
