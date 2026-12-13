/// What Apple handed back for a native sign-in, as text for the auth server.
public struct AppleCredential: Sendable, Equatable {
    /// Apple's identity token (a JWT carrying the hashed nonce).
    public var identityToken: String
    /// The single-use code the auth server trades at Apple.
    public var authorizationCode: String
    /// The member's name, which Apple gives only on the first sign-in.
    public var name: String?

    public init(identityToken: String, authorizationCode: String, name: String?) {
        self.identityToken = identityToken
        self.authorizationCode = authorizationCode
        self.name = name
    }
}
