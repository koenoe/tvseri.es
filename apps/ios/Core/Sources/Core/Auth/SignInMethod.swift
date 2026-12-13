/// A way in the member picked in the app, opened straight in the browser
/// sheet: OpenAuth's `provider` on `/authorize` skips the start page. Apple
/// isn't one: it signs in natively (`AppModel.startAppleSignIn()`).
public enum SignInMethod: Sendable, Equatable {
    case google
    /// The emailed code (OpenAuth's `code` provider).
    case email

    /// The auth server's provider key (`createApp` in apps/auth).
    var provider: String {
        switch self {
        case .google: "google"
        case .email: "code"
        }
    }
}
