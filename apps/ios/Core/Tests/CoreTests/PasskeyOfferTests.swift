import Core
import Foundation
import Testing

/// The quiet offer after sign-up: the server says when (`offer`: a new
/// account, its first day, with no passkey yet), and the device shows it
/// once per account, so a Not now stays said, also after signing out.
@MainActor
struct PasskeyOfferTests {
    /// The contract's new account (no passkey yet), offered or not.
    nonisolated private static func list(offer: Bool) -> Data {
        let answer = String(decoding: (try? Contract.data("app/passkeys/offer.json")) ?? Data(), as: UTF8.self)
        return Data((offer ? answer : answer.replacingOccurrences(of: #""offer": true"#, with: #""offer": false"#)).utf8)
    }

    private func signedIn(_ h: Harness, offer: Bool) async throws -> AppModel {
        try await h.signIn()
        try await h.answerMe()
        let model = h.model()
        await model.refresh()
        let list = Self.list(offer: offer)
        await h.server.answerAPI { _ in (200, [:], list) }
        return model
    }

    @Test func theServersOfferIsShownOncePerAccount() async throws {
        let h = Harness()
        let model = try await signedIn(h, offer: true)

        #expect(await model.takePasskeyOffer())
        let asked = await h.server.requests.filter { $0.url?.path() == "/api/app/me/passkeys" }.count
        #expect(asked == 1)

        #expect(await model.takePasskeyOffer() == false)
        // Once said, never asked again.
        #expect(await h.server.requests.filter { $0.url?.path() == "/api/app/me/passkeys" }.count == asked)
    }

    @Test func noOfferFromTheServerIsNoOffer() async throws {
        let h = Harness()
        let model = try await signedIn(h, offer: false)

        #expect(await model.takePasskeyOffer() == false)
        // Asked again next time: the server's word may change within the day.
        #expect(await model.takePasskeyOffer() == false)
    }

    @Test func itStaysSaidAfterSigningOutAndBackIn() async throws {
        let h = Harness()
        let model = try await signedIn(h, offer: true)
        #expect(await model.takePasskeyOffer())

        await model.signOut()
        try await h.signIn()
        try await h.answerMe()
        let again = h.model()
        await again.refresh()
        await h.server.answerAPI { _ in (200, [:], Self.list(offer: true)) }

        #expect(await again.takePasskeyOffer() == false)
    }

    @Test func aFailedReadIsNoOffer() async throws {
        let h = Harness()
        let model = try await signedIn(h, offer: true)
        await h.server.answerAPI { _ in (502, [:], Data(#"{"error":"Failed"}"#.utf8)) }

        #expect(await model.takePasskeyOffer() == false)
    }

    @Test func signedOutIsNoOffer() async {
        let h = Harness()
        let model = h.model()

        #expect(await model.takePasskeyOffer() == false)
        #expect(await h.server.requests.isEmpty)
    }
}
