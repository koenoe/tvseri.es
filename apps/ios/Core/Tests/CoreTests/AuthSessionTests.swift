import Core
import Foundation
import Testing

/// The session rules, ported from the dashboard's `auth-session.test.ts`:
/// only an `invalid_grant` ends a session; anything else that gives no verdict
/// keeps it.
struct AuthSessionTests {
    @Test func usesAValidAccessTokenWithoutAskingTheAuthServer() async throws {
        let h = Harness()
        let tokens = try await h.signIn(validFor: 3600)

        let access = try await h.session.accessToken()

        #expect(access == tokens.accessToken)
        #expect(await h.server.tokenCalls == 0)
    }

    @Test func refreshesWhenUnderSixtySecondsAreLeft() async throws {
        let h = Harness()
        let old = try await h.signIn(validFor: 59)

        let access = try await h.session.accessToken()

        #expect(access != old.accessToken)
        #expect(await h.server.tokenCalls == 1)
    }

    @Test func expiryComesFromTheReceivedTimePlusExpiresIn() async throws {
        let h = Harness()
        try await h.signIn(validFor: 0)
        _ = try await h.session.accessToken() // the server answers expires_in 86400

        h.clock.advance(by: 86_400 - 61)
        _ = try await h.session.accessToken()
        #expect(await h.server.tokenCalls == 1)

        h.clock.advance(by: 2)
        _ = try await h.session.accessToken()
        #expect(await h.server.tokenCalls == 2)
    }

    @Test func endsTheSessionWhenTheAuthServerRefusesTheRefreshToken() async throws {
        let h = Harness()
        try await h.signIn(validFor: -60)
        await h.server.answerToken(with: .invalidGrant)

        await #expect(throws: AuthError.signedOut) {
            try await h.session.accessToken()
        }
        #expect(try h.store.read() == nil)
    }

    @Test(arguments: [
        FakeServer.TokenAnswer.json500, .html502, .rateLimited, .malformed, .incomplete,
        .otherClientError, .network, .timeout,
    ])
    func keepsTheSessionWhenTheAuthServerGivesNoVerdict(_ answer: FakeServer.TokenAnswer) async throws {
        let h = Harness()
        let before = try await h.signIn(validFor: -60)
        await h.server.answerToken(with: answer)

        await #expect(throws: AuthError.unavailable) {
            try await h.session.accessToken()
        }
        #expect(try h.store.read() == before)
    }

    @Test func sharesOneRefreshAmongConcurrentCallersAndSavesTheNewPair() async throws {
        let h = Harness()
        try await h.signIn(validFor: -60)
        await h.server.hold(.token, until: 5)

        let results = try await withThrowingTaskGroup(of: String.self) { group in
            for _ in 0..<5 {
                group.addTask { try await h.session.accessToken() }
            }
            return try await group.reduce(into: [String]()) { $0.append($1) }
        }

        #expect(await h.server.tokenCalls == 1)
        #expect(Set(results).count == 1)
        #expect(try h.store.read()?.accessToken == results.first)
    }

    @Test func aLockedKeychainKeepsTheSession() async throws {
        let h = Harness()
        let tokens = try await h.signIn(validFor: 3600)
        h.store.isLocked = true

        await #expect(throws: AuthError.unavailable) {
            try await h.session.accessToken()
        }

        h.store.isLocked = false
        #expect(try await h.session.accessToken() == tokens.accessToken)
    }

    @Test func noStoredTokensIsSignedOut() async throws {
        let h = Harness()

        await #expect(throws: AuthError.signedOut) {
            try await h.session.accessToken()
        }
        #expect(await h.server.tokenCalls == 0)
    }

    @Test func aRefreshInterruptedAfterTheServerRotatedIsRetriedInsideTheReuseWindow() async throws {
        let h = Harness()
        try await h.signIn(validFor: -60)
        await h.server.answerToken(with: .rotateThenDrop)

        await #expect(throws: AuthError.unavailable) {
            try await h.session.accessToken()
        }

        // The stored refresh token is already spent, but the server still
        // answers it with the pair it was rotated into.
        let access = try await h.session.accessToken()
        #expect(await h.server.tokenCalls == 2)
        #expect(try h.store.read()?.accessToken == access)
    }

    @Test func writesTheRotatedPairToTheStoreBeforeUsingIt() async throws {
        let h = Harness()
        try await h.signIn(validFor: -60)
        let store = h.store
        let seen = SeenTokens()
        await h.server.onAPIRequest { seen.record(try? store.read()?.accessToken) }

        _ = try await h.client.get("/api/app/me")

        let used = try #require(await h.server.apiCalls.first)
        #expect(seen.values == [used])
    }

    @Test func theRefreshAndItsKeychainWriteRunInsideOneBackgroundActivity() async throws {
        let h = Harness()
        try await h.signIn(validFor: -60)
        let store = h.store
        h.background.checkAtEnd { (try? store.read()?.accessToken) ?? "nothing stored" }

        let access = try await h.session.accessToken()

        // The activity ends only once the rotated pair is in the store, so a
        // suspension can't fall between the rotation and the write.
        #expect(h.background.events == ["begin Refresh the session", "end Refresh the session: \(access)"])
    }

    @Test func aValidTokenAsksForNoBackgroundTime() async throws {
        let h = Harness()
        try await h.signIn(validFor: 3600)

        _ = try await h.session.accessToken()

        #expect(h.background.events.isEmpty)
    }
}
