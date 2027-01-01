import Testing
@testable import SashCore

@Test func versionsCompareAsNumbers() {
    func v(_ s: String) -> Version { Version(s)! }
    #expect(v("1.10.0") > v("1.9.9"))
    #expect(v("v2.0.0") > v("1.99.99"))
    #expect(v("v1.2.0") == v("1.2.0"))
    #expect(!(v("1.2.0") > v("1.2.0")))
    #expect(v("v1.2.3").description == "1.2.3")
}

@Test func onlyPlainVersionsCount() {
    for s in ["", "dev", "1.2", "1.2.3.4", "1.2.x", "1..2", "-1.2.3", "latest", "1.2.3-beta", "../../1.2.3", "1.2.99999999999999999999"] { #expect(Version(s) == nil, "\(s)") }
}
