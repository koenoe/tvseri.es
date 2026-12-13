import CryptoKit
import Foundation

/// The nonce of one native Sign in with Apple. Apple gets `hashed` (the
/// request's `nonce`) and signs it into the identity token; the auth server
/// gets `raw` and hashes it again to match, so a token caught on its way
/// can't be traded without the value only this app held.
public struct AppleNonce: Sendable, Equatable {
    /// 32 random bytes, base64url: what the auth server is sent.
    public let raw: String
    /// Lowercase hex SHA-256 of `raw`: what Apple is sent.
    public let hashed: String

    /// A fresh nonce.
    public init() {
        var generator = SystemRandomNumberGenerator()
        let bytes = Data((0..<32).map { _ in UInt8.random(in: .min ... .max, using: &generator) })
        self.init(raw: bytes.base64EncodedString()
            .replacing("+", with: "-")
            .replacing("/", with: "_")
            .replacing("=", with: ""))
    }

    /// A known raw value, for the vector the auth server checks too.
    public init(raw: String) {
        self.raw = raw
        hashed = SHA256.hash(data: Data(raw.utf8)).map { String(format: "%02x", $0) }.joined()
    }
}
