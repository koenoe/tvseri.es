import Foundation

extension AppModel {
    /// How long the Apple pill waits for a passkey challenge before its
    /// sheet opens with Apple alone: a slow auth server (a cold start) never
    /// holds Apple back for long, and the passkey row still has its own.
    static let passkeyChallengeWait: TimeInterval = 1.5

    /// Signs in with a saved passkey ("Use a passkey"): a challenge from the
    /// auth server, signed by the platform in `assert`, which hands back
    /// `nil` when the member closed its sheet (no error, as with Apple's) and
    /// throws when the platform failed. The session then starts as every
    /// other sign-in's does.
    public func signInWithPasskey(through assert: (PasskeyChallenge) async throws -> PasskeyAssertion?) async {
        guard startSigningIn() else { return }
        defer { isSigningIn = false }
        let startedAt = services.now()
        let challenge: PasskeyChallenge
        do {
            challenge = try await services.authServer.passkeyOptions()
        } catch {
            signInError = .unavailable
            return
        }
        let assertion: PasskeyAssertion?
        do {
            assertion = try await assert(challenge)
        } catch {
            signInError = .refused
            return
        }
        guard let assertion else { return }
        await exchangePasskey(assertion, startedAt: startedAt)
    }

    /// The scene's Apple pill: one system sheet with Sign in with Apple and,
    /// when a challenge came in time, the member's saved passkeys (Apple's
    /// documented pattern). `present` shows it and hands back what was
    /// picked, `nil` when the sheet was closed, or throws when it failed.
    public func signInNatively(through present: (NativeSignInRequest) async throws -> NativeSignInAnswer?) async {
        guard startSigningIn() else { return }
        defer { isSigningIn = false }
        let startedAt = services.now()
        let nonce = AppleNonce()
        let challenge = try? await services.authServer.passkeyOptions(timeout: Self.passkeyChallengeWait)
        let answer: NativeSignInAnswer?
        do {
            answer = try await present(NativeSignInRequest(appleNonce: nonce.hashed, passkey: challenge))
        } catch {
            signInError = .refused
            return
        }
        switch answer {
        case nil:
            return
        case let .apple(credential):
            await exchangeApple(credential, nonce: nonce, startedAt: startedAt)
        case let .passkey(assertion):
            await exchangePasskey(assertion, startedAt: startedAt)
        }
    }

    private func exchangePasskey(_ assertion: PasskeyAssertion, startedAt: Date) async {
        do {
            try await beginSession(startedAt: startedAt) { server throws(RefreshFailure) in
                try await server.exchangePasskey(assertion)
            }
        } catch {
            signInError = error
        }
    }
}
