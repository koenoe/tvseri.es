import CryptoKit
import Foundation

/// One sign-in in the browser: the URL to open, and the secrets only this app
/// holds to finish it (RFC 7636 PKCE with S256, and a state to match the
/// callback against). The callback is an https universal link on the web's
/// host (`/sign-in/ios`), claimed by the AASA's `webcredentials`.
public struct SignInRequest: Sendable {
    /// Where the auth server sends the browser back (`clientsFor` in apps/auth).
    public static let callbackPath = "/sign-in/ios"

    public let url: URL
    public let callbackHost: String
    let redirectURI: URL
    let state: String
    let verifier: String

    /// `provider` (a way's id from the config) opens that way in directly;
    /// none, the start page.
    public init(server: AuthServer, callbackHost: String, provider: String? = nil) {
        guard let redirectURI = URL(string: "https://\(callbackHost)\(Self.callbackPath)") else {
            preconditionFailure("Not a host: \(callbackHost)")
        }
        self.callbackHost = callbackHost
        self.redirectURI = redirectURI
        state = Self.randomURLSafe(bytes: 16)
        verifier = Self.randomURLSafe(bytes: 32)
        url = server.authorizeURL(
            redirectURI: redirectURI,
            state: state,
            challenge: Self.challenge(for: verifier),
            provider: provider
        )
    }

    /// The code the callback carries, when it answers this request; `nil`
    /// when the member cancelled at Apple inside the sheet (Apple's
    /// `user_cancelled_authorize`, passed on by the auth server), which is
    /// no error, as a closed sheet isn't.
    func code(from callback: URL) throws(SignInError) -> String? {
        guard let components = URLComponents(url: callback, resolvingAgainstBaseURL: false),
              components.scheme == "https",
              components.host == callbackHost,
              components.path == Self.callbackPath
        else { throw .refused }
        let items = components.queryItems ?? []
        func value(_ name: String) -> String? { items.first { $0.name == name }?.value }
        // The auth server's error redirect carries no state; a cancel only
        // ends this sign-in quietly, so it needs none.
        if value("error") == "user_cancelled_authorize" { return nil }
        // Another sign-in's answer, or none at all: never exchanged.
        guard value("state") == state else { throw .refused }
        guard value("error") == nil, let code = value("code"), !code.isEmpty else { throw .refused }
        return code
    }

    static func challenge(for verifier: String) -> String {
        base64URL(Data(SHA256.hash(data: Data(verifier.utf8))))
    }

    private static func randomURLSafe(bytes count: Int) -> String {
        var generator = SystemRandomNumberGenerator()
        return base64URL(Data((0..<count).map { _ in UInt8.random(in: .min ... .max, using: &generator) }))
    }

    private static func base64URL(_ data: Data) -> String {
        data.base64EncodedString()
            .replacing("+", with: "-")
            .replacing("/", with: "_")
            .replacing("=", with: "")
    }
}
