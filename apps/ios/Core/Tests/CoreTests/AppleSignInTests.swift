import Core
import Foundation
import Testing

/// Sign in with Apple, native: the app asks Apple with a hashed nonce, then
/// trades Apple's identity token and code, with the raw nonce, for the auth
/// server's own pair (OpenAuth's client_credentials grant), and starts the
/// session as the browser sign-in does.
@MainActor
struct AppleSignInTests {
    /// What Apple hands back for the nonce the model gave it.
    private func credential(for hashed: String, name: String? = nil) -> AppleCredential {
        AppleCredential(
            identityToken: FakeServer.appleIdentityToken(nonce: hashed),
            authorizationCode: "apple-code",
            name: name
        )
    }

    private func form(of request: URLRequest?) -> [String: String] {
        guard let body = request?.httpBody, let string = String(data: body, encoding: .utf8) else { return [:] }
        var components = URLComponents()
        components.percentEncodedQuery = string
        return Dictionary((components.queryItems ?? []).map { ($0.name, $0.value ?? "") }, uniquingKeysWith: { _, last in last })
    }

    @Test func tradesTheIdentityTokenAndCodeWithTheRawNonceAndStoresThePairFirst() async throws {
        let h = Harness()
        try await h.answerMe()
        let model = h.model()

        let hashed = model.startAppleSignIn()
        await model.finishAppleSignIn(.authorized(credential(for: hashed, name: "Ana Lima")))

        #expect(model.phase == .signedIn)
        #expect(model.signInError == nil)
        #expect(model.me?.username == "alex")
        let stored = try #require(try h.store.read())
        #expect(stored.expiresAt == h.clock.now + 86_400)
        #expect(h.background.events.first == "begin Finish signing in")

        let sent = await h.server.requests.first { $0.url?.path() == "/token" }
        let fields = form(of: sent)
        #expect(sent?.url?.host() == FakeServer.authHost)
        #expect(Set(fields.keys) == ["grant_type", "provider", "client_id", "client_secret", "code", "nonce", "name"])
        #expect(fields["grant_type"] == "client_credentials")
        #expect(fields["provider"] == "apple_native")
        #expect(fields["client_id"] == "ios")
        #expect(fields["client_secret"] == FakeServer.appleIdentityToken(nonce: hashed))
        #expect(fields["code"] == "apple-code")
        #expect(fields["name"] == "Ana Lima")
        #expect(fields["nonce"] != hashed) // the raw value, never the hash Apple saw
    }

    @Test func noNameIsSentWhenAppleGaveNone() async throws {
        let h = Harness()
        try await h.answerMe()
        let model = h.model()

        await model.finishAppleSignIn(.authorized(credential(for: model.startAppleSignIn())))

        #expect(model.phase == .signedIn)
        let sent = await h.server.requests.first { $0.url?.path() == "/token" }
        #expect(form(of: sent)["name"] == nil)
    }

    @Test func cancellingAtAppleIsNoError() async {
        let h = Harness()
        let model = h.model()

        _ = model.startAppleSignIn()
        await model.finishAppleSignIn(.cancelled)

        #expect(model.phase == .signedOut)
        #expect(model.signInError == nil)
        #expect(await h.server.tokenCalls == 0)
    }

    @Test func appleFailingIsARefusedSignIn() async {
        let h = Harness()
        let model = h.model()

        _ = model.startAppleSignIn()
        await model.finishAppleSignIn(.failed)

        #expect(model.signInError == .refused)
        #expect(await h.server.tokenCalls == 0)
    }

    /// A token Apple issued for another nonce (a replay) never signs in.
    @Test func anIdentityTokenForAnotherNonceIsRefused() async throws {
        let h = Harness()
        let model = h.model()

        _ = model.startAppleSignIn()
        await model.finishAppleSignIn(.authorized(credential(for: AppleNonce().hashed)))

        #expect(model.phase == .signedOut)
        #expect(model.signInError == .refused)
        #expect(try h.store.read() == nil)
    }

    /// Each Apple request gets its own nonce, used once.
    @Test func theNonceIsUsedOnce() async throws {
        let h = Harness()
        try await h.answerMe()
        let model = h.model()
        let first = model.startAppleSignIn()
        let second = model.startAppleSignIn()
        #expect(first != second)

        await model.finishAppleSignIn(.authorized(credential(for: second)))
        #expect(model.phase == .signedIn)
        await model.endSession()

        await model.finishAppleSignIn(.authorized(credential(for: second)))
        #expect(model.phase == .signedOut)
        #expect(model.signInError == .refused)
        #expect(await h.server.tokenCalls == 1)
    }

    @Test func aFinishWithoutAStartIsRefusedWithoutAsking() async {
        let h = Harness()
        let model = h.model()

        await model.finishAppleSignIn(.authorized(credential(for: AppleNonce().hashed)))

        #expect(model.signInError == .refused)
        #expect(await h.server.tokenCalls == 0)
    }

    @Test(arguments: [
        (FakeServer.TokenAnswer.invalidGrant, SignInError.refused),
        (.otherClientError, .unavailable), // Apple off on this stage: OpenAuth's 400 for an unknown provider
        (.json500, .unavailable),
        (.html502, .unavailable),
        (.timeout, .unavailable),
        (.malformed, .unavailable),
    ])
    func theAuthServersAnswerMapsToTheSignInError(_ answer: FakeServer.TokenAnswer, _ error: SignInError) async {
        let h = Harness()
        let model = h.model()
        await h.server.answerToken(with: answer)

        await model.finishAppleSignIn(.authorized(credential(for: model.startAppleSignIn())))

        #expect(model.phase == .signedOut)
        #expect(model.signInError == error)
        #expect(!model.isSigningIn)
    }

    /// The account made by this sign-in is welcomed, as after the browser's.
    @Test func theSignInThatMadeTheAccountWelcomes() async throws {
        let h = Harness()
        var member = try JSONSerialization.jsonObject(with: Contract.data("app/me/member.json")) as! [String: Any]
        member["createdAt"] = "2026-12-04T12:00:05.000Z" // 5 s after the test clock's now
        let fresh = try JSONSerialization.data(withJSONObject: member)
        await h.server.answerAPI { _ in (200, [:], fresh) }
        let model = h.model()

        await model.finishAppleSignIn(.authorized(credential(for: model.startAppleSignIn())))

        #expect(model.takeWelcome())
    }
}
