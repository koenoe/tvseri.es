import Core
import Foundation
import Testing

/// Sign in with Apple, native (the Apple pill's sheet, `signInNatively`):
/// the app asks Apple with a hashed nonce, then trades Apple's identity token
/// and code, with the raw nonce, for the auth server's own pair (OpenAuth's
/// client_credentials grant), and starts the session as the browser sign-in
/// does.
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

    /// Apple's answer in the pill's sheet, for the nonce that sheet carried.
    private func apple(name: String? = nil) -> (NativeSignInRequest) -> NativeSignInAnswer? {
        { .apple(self.credential(for: $0.appleNonce, name: name)) }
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
        var hashed = ""

        await model.signInNatively { request in
            hashed = request.appleNonce
            return self.apple(name: "Ana Lima")(request)
        }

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

        await model.signInNatively(through: apple())

        #expect(model.phase == .signedIn)
        let sent = await h.server.requests.first { $0.url?.path() == "/token" }
        #expect(form(of: sent)["name"] == nil)
    }

    @Test func closingTheSheetIsNoError() async {
        let h = Harness()
        let model = h.model()

        await model.signInNatively { _ in nil }

        #expect(model.phase == .signedOut)
        #expect(model.signInError == nil)
        #expect(!model.isSigningIn)
        #expect(await h.server.tokenCalls == 0)
    }

    @Test func theSheetFailingIsARefusedSignIn() async {
        let h = Harness()
        let model = h.model()

        await model.signInNatively { _ in throw URLError(.cancelled) }

        #expect(model.signInError == .refused)
        #expect(!model.isSigningIn)
        #expect(await h.server.tokenCalls == 0)
    }

    /// A token Apple issued for another nonce (a replay) never signs in.
    @Test func anIdentityTokenForAnotherNonceIsRefused() async throws {
        let h = Harness()
        let model = h.model()

        await model.signInNatively { _ in .apple(self.credential(for: AppleNonce().hashed)) }

        #expect(model.phase == .signedOut)
        #expect(model.signInError == .refused)
        #expect(try h.store.read() == nil)
    }

    /// Each sheet carries its own nonce, so an earlier sheet's answer never
    /// signs in again.
    @Test func eachSheetHasItsOwnNonce() async throws {
        let h = Harness()
        try await h.answerMe()
        let model = h.model()
        var first: NativeSignInAnswer?

        await model.signInNatively { request in
            first = self.apple()(request)
            return first
        }
        #expect(model.phase == .signedIn)
        await model.endSession()

        // The auth server checks the token's nonce against the one sent.
        await model.signInNatively { _ in first }
        #expect(model.phase == .signedOut)
        #expect(model.signInError == .refused)
        #expect(try h.store.read() == nil)
    }

    /// Only one sign-in at a time: a second press while the sheet is up asks
    /// nothing.
    @Test func aSecondPressWhileTheSheetIsUpDoesNothing() async throws {
        let h = Harness()
        try await h.answerMe()
        let model = h.model()
        var inner = false

        await model.signInNatively { request in
            await model.signInNatively { _ in
                inner = true
                return nil
            }
            return self.apple()(request)
        }

        #expect(!inner)
        #expect(model.phase == .signedIn)
        #expect(await h.server.tokenCalls == 1)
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

        await model.signInNatively(through: apple())

        #expect(model.phase == .signedOut)
        #expect(model.signInError == error)
        #expect(!model.isSigningIn)
    }

    /// The account made by this sign-in opens the welcome, as after the browser's.
    @Test func theSignInThatMadeTheAccountWelcomes() async throws {
        let h = Harness()
        var member = try JSONSerialization.jsonObject(with: Contract.data("app/me/member.json")) as! [String: Any]
        member["createdAt"] = "2026-12-04T12:00:05.000Z" // 5 s after the test clock's now
        let fresh = try JSONSerialization.data(withJSONObject: member)
        await h.server.answerAPI { _ in (200, [:], fresh) }
        let model = h.model()

        await model.signInNatively(through: apple())

        #expect(model.welcomeDue)
    }
}
