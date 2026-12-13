import AuthenticationServices
import Core
import SwiftUI

extension AppModel {
    /// Signs in through the auth server's pages in the system browser sheet,
    /// in a private session, coming back through the https callback
    /// (`/sign-in/ios`), opened straight on `provider` (a way's id from the
    /// config). The shell updates in place once it succeeds.
    func signIn(with session: WebAuthenticationSession, via provider: String?) async {
        let host = callbackHost
        await signIn(via: provider) { url in
            do {
                return try await session.authenticate(
                    using: url,
                    callback: .https(host: host, path: SignInRequest.callbackPath),
                    // No cookies shared with Safari: nothing to ask the member
                    // about, and nothing left behind on sign-out.
                    preferredBrowserSession: .ephemeral,
                    additionalHeaderFields: [:]
                )
            } catch ASWebAuthenticationSessionError.canceledLogin {
                return nil
            }
        }
    }

    /// Sign in with Apple, natively: Apple's own sheet (Face ID) with a fresh
    /// nonce, then the auth server's exchange.
    func signInWithApple() async {
        let nonce = startAppleSignIn()
        let outcome = await AppleAuthorization.run(nonce: nonce)
        await finishAppleSignIn(outcome)
    }
}
