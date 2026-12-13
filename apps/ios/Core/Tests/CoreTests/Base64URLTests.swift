import Core
import Foundation
import Testing

/// base64url (RFC 4648 §5, no padding): how the auth server and the API
/// carry bytes, a passkey's above all, so every length must survive the
/// round trip, and the server's unpadded text must read back.
struct Base64URLTests {
    @Test(arguments: 0...5)
    func everyLengthRoundTrips(_ count: Int) throws {
        let bytes = Data((0..<count).map { UInt8(250 - $0 * 37 % 256) })

        let text = bytes.base64URLEncodedString()

        #expect(!text.contains("="))
        #expect(!text.contains("+"))
        #expect(!text.contains("/"))
        #expect(try #require(Data(base64URLEncoded: text)) == bytes)
    }

    /// RFC 4648's own vectors, written the url-safe way.
    @Test func knownAnswers() {
        #expect(Data([0xfb, 0xff]).base64URLEncodedString() == "-_8")
        #expect(Data("foob".utf8).base64URLEncodedString() == "Zm9vYg")
        #expect(Data(base64URLEncoded: "-_8") == Data([0xfb, 0xff]))
        #expect(Data(base64URLEncoded: "Zm9vYmE") == Data("fooba".utf8))
    }

    @Test(arguments: ["Zm9v+g", "Zm9v/g", "Zm9vYg==", "Z", "a b"])
    func textThatIsntBase64URLReadsAsNothing(_ text: String) {
        #expect(Data(base64URLEncoded: text) == nil)
    }
}
