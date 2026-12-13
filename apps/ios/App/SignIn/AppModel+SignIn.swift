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

    /// Apple's pill: one system sheet with Sign in with Apple and the
    /// passkeys saved for tvseri.es (Face ID), then the auth server's
    /// exchange for whichever was picked.
    func signInWithApple() async {
        await signInNatively(through: PasskeySheets.signIn)
    }

    /// One of the other ways: a passkey in the platform's sheet, any other
    /// in the browser sheet, opened straight on its provider.
    func signIn(_ way: SignInWay, with session: WebAuthenticationSession) async {
        switch way.kind {
        case .apple: await signInWithApple()
        case .passkey: await signInWithPasskey(through: PasskeySheets.assert)
        case .web: await signIn(with: session, via: way.provider)
        }
    }
}
