import Foundation

/// base64url without padding (RFC 4648 §5): how the auth server and the API
/// carry bytes in text (PKCE, nonces, a passkey's challenge and responses).
extension Data {
    public func base64URLEncodedString() -> String {
        base64EncodedString()
            .replacing("+", with: "-")
            .replacing("/", with: "_")
            .replacing("=", with: "")
    }

    /// The bytes of unpadded base64url text; nil for anything else (padding,
    /// `+` or `/`, a length no encoding has).
    public init?(base64URLEncoded text: String) {
        guard text.allSatisfy({ $0.isASCII && ($0.isLetter || $0.isNumber || $0 == "-" || $0 == "_") }),
              text.count % 4 != 1
        else { return nil }
        let standard = text.replacing("-", with: "+").replacing("_", with: "/")
        let padded = standard + String(repeating: "=", count: (4 - standard.count % 4) % 4)
        self.init(base64Encoded: padded)
    }
}
