/// One native sign-in sheet (the scene's Apple pill): Sign in with Apple
/// and, when the auth server handed out a challenge, the passkeys saved for
/// tvseri.es, in the same system sheet (Apple's documented pattern for
/// `ASAuthorizationController`).
public struct NativeSignInRequest: Sendable, Equatable {
    /// The hashed nonce for Apple's request.
    public let appleNonce: String
    /// nil when no challenge came in time: the sheet offers Apple alone.
    public let passkey: PasskeyChallenge?
}

/// What the member picked in that sheet.
public enum NativeSignInAnswer: Sendable, Equatable {
    case apple(AppleCredential)
    case passkey(PasskeyAssertion)
}
