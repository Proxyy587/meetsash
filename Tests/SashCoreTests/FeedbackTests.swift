import Foundation
import Testing
@testable import SashCore

@Test func feedbackNeedsOnlyAMessage() {
    var f = Feedback()
    f.message = " \n "
    #expect(f.isEmpty)
    f.message = "It jumps."
    #expect(!f.isEmpty && f.emailLooksRight && f.tooLongBy == 0)
}

@Test func feedbackNoticesAMistypedEmail() {
    var f = Feedback()
    for (address, ok) in [("", true), (" a@b.co ", true), ("a@b", false), ("nobody", false), ("a b@c.de", false)] { f.email = address; #expect(f.emailLooksRight == ok, "\(address)") }
}

@Test func feedbackCountsLikeTheRelay() {
    var f = Feedback()
    f.message = String(repeating: "🚡", count: Feedback.longest / 2) + "ab"
    #expect(f.tooLongBy == 2)
}

@Test func feedbackSendsOnlyWhatWasFilledIn() {
    var f = Feedback()
    f.kind = .idea; f.message = " More\nroom "; f.pictures = [Data("jpeg".utf8)]
    #expect(String(decoding: f.body(boundary: "x"), as: UTF8.self) == [
        "--x", "Content-Disposition: form-data; name=\"kind\"", "", "idea",
        "--x", "Content-Disposition: form-data; name=\"message\"", "", "More\nroom",
        "--x", "Content-Disposition: form-data; name=\"picture\"; filename=\"1.jpg\"", "Content-Type: image/jpeg", "", "jpeg",
        "--x--", "",
    ].joined(separator: "\r\n"))
}
