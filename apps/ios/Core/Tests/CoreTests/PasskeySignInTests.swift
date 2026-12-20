import Core
import Foundation
import Testing

/// Signing in with a passkey, native: the auth server hands out a challenge
/// (`/passkey/options`), the platform signs it, and the assertion is traded
/// for the auth server's own pair (OpenAuth's client_credentials grant on
/// the `passkey_native` provider), then the session starts as every other
/// sign-in's does.
@MainActor
struct PasskeySignInTests {
    /// The platform's answer for a passkey the server knows: the challenge
    /// it was handed, signed.
    private static func assertion(for challenge: PasskeyChallenge, id: Data = FakeServer.passkeyID, userID: Data? = Data("01STUBALEX".utf8)) -> PasskeyAssertion {
        let client = #"{"type":"webauthn.get","challenge":"\#(challenge.challenge.base64URLEncodedString())","origin":"https://\#(challenge.relyingParty)"}"#
        return PasskeyAssertion(
            credentialID: id,
            clientDataJSON: Data(client.utf8),
            authenticatorData: Data([0x49, 0x96, 0x0d, 0xe5]),
            signature: Data([0x30, 0x45, 0x02, 0x21]),
            userID: userID
        )
    }

    private func form(of request: URLRequest?) -> [String: String] {
        guard let body = request?.httpBody, let string = String(data: body, encoding: .utf8) else { return [:] }
        var components = URLComponents()
        components.percentEncodedQuery = string
        return Dictionary((components.queryItems ?? []).map { ($0.name, $0.value ?? "") }, uniquingKeysWith: { _, last in last })
    }

    @Test func asksForAChallengeThenTradesTheSignedAssertion() async throws {
        let h = Harness()
        try await h.answerMe()
        let model = h.model()
        var handed: PasskeyChallenge?

        await model.signInWithPasskey { challenge in
            handed = challenge
            return Self.assertion(for: challenge)
        }

        #expect(model.phase == .signedIn)
        #expect(model.signInError == nil)
        #expect(!model.isSigningIn)
        #expect(model.me?.username == "alex")
        let stored = try #require(try h.store.read())
        #expect(stored.expiresAt == h.clock.now + 86_400)
        #expect(h.background.events.first == "begin Finish signing in")

        let challenge = try #require(handed)
        #expect(challenge.relyingParty == "tvseri.es")
        #expect(challenge.challenge.count == 32)

        let asked = try #require(await h.server.requests.first { $0.url?.path() == "/passkey/options" })
        #expect(asked.url?.host() == FakeServer.authHost)
        #expect(asked.httpMethod == "POST")
        #expect(asked.value(forHTTPHeaderField: "Content-Type") == "application/json")
        #expect(asked.httpBody == Data("{}".utf8))

        let sent = await h.server.requests.first { $0.url?.path() == "/token" }
        let fields = form(of: sent)
        let assertion = Self.assertion(for: challenge)
        #expect(Set(fields.keys) == ["grant_type", "provider", "client_id", "client_secret", "credential_id", "client_data_json", "authenticator_data", "user_handle"])
        #expect(fields["grant_type"] == "client_credentials")
        #expect(fields["provider"] == "passkey_native")
        #expect(fields["client_id"] == "ios")
        #expect(fields["client_secret"] == assertion.signature.base64URLEncodedString())
        #expect(fields["credential_id"] == FakeServer.passkeyID.base64URLEncodedString())
        #expect(fields["client_data_json"] == assertion.clientDataJSON.base64URLEncodedString())
        #expect(fields["authenticator_data"] == assertion.authenticatorData.base64URLEncodedString())
        #expect(fields["user_handle"] == Data("01STUBALEX".utf8).base64URLEncodedString())
    }

    @Test func noUserHandleIsSentWhenTheAssertionHasNone() async throws {
        let h = Harness()
        try await h.answerMe()
        let model = h.model()

        await model.signInWithPasskey { Self.assertion(for: $0, userID: nil) }

        #expect(model.phase == .signedIn)
        let sent = await h.server.requests.first { $0.url?.path() == "/token" }
        #expect(form(of: sent)["user_handle"] == nil)
    }

    @Test func cancellingThePlatformsSheetIsNoError() async {
        let h = Harness()
        let model = h.model()

        await model.signInWithPasskey { _ in nil }

        #expect(model.phase == .signedOut)
        #expect(model.signInError == nil)
        #expect(!model.isSigningIn)
        #expect(await h.server.tokenCalls == 0)
    }

    @Test func thePlatformFailingIsARefusedSignIn() async {
        let h = Harness()
        let model = h.model()

        await model.signInWithPasskey { _ in throw URLError(.cancelled) }

        #expect(model.signInError == .refused)
        #expect(await h.server.tokenCalls == 0)
    }

    /// No challenge, no sheet: the auth server is away.
    @Test func noChallengeIsAnUnavailableSignInAndThePlatformIsNeverAsked() async {
        let h = Harness()
        let model = h.model()
        await h.server.failPasskeyOptions()
        var asked = false

        await model.signInWithPasskey { _ in
            asked = true
            return nil
        }

        #expect(!asked)
        #expect(model.signInError == .unavailable)
        #expect(!model.isSigningIn)
    }

    /// A passkey the auth server doesn't know (removed in Settings, another
    /// site's), or a challenge already used: `invalid_grant`.
    @Test func anUnknownPasskeyIsRefused() async throws {
        let h = Harness()
        let model = h.model()

        await model.signInWithPasskey { Self.assertion(for: $0, id: Data("someone else".utf8)) }

        #expect(model.phase == .signedOut)
        #expect(model.signInError == .refused)
        #expect(try h.store.read() == nil)
    }

    @Test func aChallengeIsUsedOnce() async throws {
        let h = Harness()
        try await h.answerMe()
        let model = h.model()
        var first: PasskeyChallenge?
        await model.signInWithPasskey { challenge in
            first = challenge
            return Self.assertion(for: challenge)
        }
        #expect(model.phase == .signedIn)
        await model.endSession()
        let replay = try #require(first)

        await model.signInWithPasskey { _ in Self.assertion(for: replay) }

        #expect(model.phase == .signedOut)
        #expect(model.signInError == .refused)
    }

    @Test(arguments: [
        (FakeServer.TokenAnswer.invalidGrant, SignInError.refused),
        (.otherClientError, .unavailable),
        (.json500, .unavailable),
        (.html502, .unavailable),
        (.timeout, .unavailable),
        (.malformed, .unavailable),
    ])
    func theAuthServersAnswerMapsToTheSignInError(_ answer: FakeServer.TokenAnswer, _ error: SignInError) async {
        let h = Harness()
        let model = h.model()
        await h.server.answerToken(with: answer)

        await model.signInWithPasskey { Self.assertion(for: $0) }

        #expect(model.phase == .signedOut)
        #expect(model.signInError == error)
        #expect(!model.isSigningIn)
    }

    // MARK: The Apple pill: Apple and saved passkeys in one sheet

    @Test func theApplePillOffersAppleAndAPasskeyInOneSheetAndTradesThePasskeyPicked() async throws {
        let h = Harness()
        try await h.answerMe()
        let model = h.model()
        var shown: NativeSignInRequest?

        await model.signInNatively { request in
            shown = request
            let challenge = try #require(request.passkey)
            return .passkey(Self.assertion(for: challenge))
        }

        let request = try #require(shown)
        #expect(request.appleNonce.count == 64)
        #expect(request.passkey?.relyingParty == "tvseri.es")
        #expect(model.phase == .signedIn)
        #expect(model.signInError == nil)
        let sent = await h.server.requests.first { $0.url?.path() == "/token" }
        #expect(form(of: sent)["provider"] == "passkey_native")
    }

    /// Asked for as the button shows, the challenge is there at the tap: the
    /// sheet opens on it with no wait, again after a closed sheet, and a new
    /// one is asked for once it's used or too old.
    @Test func aPreparedChallengeOpensTheSheetWithoutAskingAgain() async throws {
        let h = Harness()
        try await h.answerMe()
        let model = h.model()
        func asked() async -> Int {
            await h.server.requests.count { $0.url?.path() == "/passkey/options" }
        }

        await model.prepareSignIn()
        await model.prepareSignIn()
        var shown: [PasskeyChallenge?] = []
        await model.signInNatively { shown.append($0.passkey); return nil }
        #expect(await asked() == 1)

        h.clock.advance(by: 181)
        await model.signInNatively { shown.append($0.passkey); return nil }
        #expect(await asked() == 2)
        #expect(shown.count == 2 && shown.allSatisfy { $0 != nil } && shown[0] != shown[1])

        await model.prepareSignIn()
        await model.signInWithPasskey { Self.assertion(for: $0) }
        #expect(model.phase == .signedIn)
        #expect(await asked() == 3)
        await model.endSession()
        await model.signInWithPasskey { _ in nil }
        #expect(await asked() == 4)
    }

    /// No challenge: the sheet still opens, with Apple alone, and signs in.
    @Test func withoutAChallengeTheApplePillOffersAppleAlone() async throws {
        let h = Harness()
        try await h.answerMe()
        let model = h.model()
        await h.server.failPasskeyOptions()
        var shown: NativeSignInRequest?

        await model.signInNatively { request in
            shown = request
            return .apple(AppleCredential(
                identityToken: FakeServer.appleIdentityToken(nonce: request.appleNonce),
                authorizationCode: "apple-code",
                name: nil
            ))
        }

        #expect(shown != nil)
        #expect(shown?.passkey == nil)
        #expect(model.phase == .signedIn)
        #expect(model.signInError == nil)
    }
}
