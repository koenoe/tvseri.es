/// Why there is no access token to send.
public enum AuthError: Error, Sendable, Equatable {
    /// Nothing stored, or the auth server refused the refresh token. The only
    /// outcome that ends a session.
    case signedOut
    /// No verdict (offline, auth server down, Keychain locked). The session
    /// stays; the next request asks again.
    case unavailable
}
