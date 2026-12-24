import Core
import Foundation
import Testing

/// The nonce of a native Sign in with Apple: Apple gets its SHA-256 and puts
/// it in the identity token; the auth server gets the raw value and hashes it
/// again to match.
struct AppleNonceTests {
    /// The vector the auth server's test asserts too (apps/auth), so both
    /// sides provably hash the same way.
    @Test func knownAnswer() {
        let nonce = AppleNonce(raw: "tvseri.es nonce vector")

        #expect(nonce.hashed == "2f9392321c3b6d031fec576c212fec6f9bb93b6bbfb30b8647ccb7294906e7e3")
    }

    @Test func everyNonceIsFresh() {
        let nonces = Set((0..<32).map { _ in AppleNonce().raw })

        #expect(nonces.count == 32)
    }

    @Test func theRawValueIsThirtyTwoRandomBytesURLSafe() {
        let raw = AppleNonce().raw

        #expect(raw.count == 43)
        #expect(raw.allSatisfy { $0.isLetter || $0.isNumber || $0 == "-" || $0 == "_" })
    }
}
