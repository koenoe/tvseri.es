import AuthenticationServices
import Core
import SwiftUI

extension AppModel {
    /// Signs in through the auth server's pages in the browser sheet
    /// (`browserSheet`), opened straight on `provider` (a way's id from the
    /// config). The shell updates in place once it succeeds.
    func signIn(via provider: String?) async {
        await signIn(via: provider, through: browserSheet)
    }

    /// A fresh sign-in in the same sheet, for a change that wants a recent
    /// one (403 `ReauthRequired`: adding a passkey).
    func signInAgain() async -> ReauthOutcome {
        await signInAgain(through: browserSheet)
    }

    /// The auth server's pages in the system browser sheet, coming back
    /// through the https callback (`/sign-in/ios`); `nil` when the member
    /// closed it.
    private func browserSheet(_ url: URL) async throws -> URL? {
        try await BrowserSheet.open(url, callback: .https(host: callbackHost, path: SignInRequest.callbackPath))
    }

    /// Apple's pill: one system sheet with Sign in with Apple and the
    /// passkeys saved for tvseri.es (Face ID), then the auth server's
    /// exchange for whichever was picked.
    func signInWithApple() async {
        await signInNatively(through: PasskeySheets.signIn)
    }

    /// One of the other ways: a passkey in the platform's sheet, any other
    /// in the browser sheet, opened straight on its provider.
    func signIn(_ way: SignInWay) async {
        switch way.kind {
        case .apple: await signInWithApple()
        case .passkey: await signInWithPasskey(through: PasskeySheets.assert)
        case .web: await signIn(via: way.provider)
        }
    }
}
