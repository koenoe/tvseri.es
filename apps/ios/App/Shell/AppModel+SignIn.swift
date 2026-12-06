import AuthenticationServices
import Core
import SwiftUI

extension AppModel {
    /// Signs in through the auth server's pages in the system browser sheet,
    /// in a private session, coming back through the https callback
    /// (`/sign-in/ios`). The shell updates in place once it succeeds.
    func signIn(with session: WebAuthenticationSession) async {
        let host = callbackHost
        await signIn { url in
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
}
