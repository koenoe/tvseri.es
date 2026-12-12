/// Why a sign-in didn't end signed in. Cancelling isn't one: the member
/// closed the sheet, and the welcome screen stays as it was.
public enum SignInError: Error, Sendable, Equatable {
    /// The callback didn't answer this sign-in (another state, an error, no
    /// code) or the auth server refused the code.
    case refused
    /// No verdict: offline, a timeout, the auth server down.
    case unavailable
}
