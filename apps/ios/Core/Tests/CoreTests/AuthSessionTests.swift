@testable import Core
import Foundation
import Synchronization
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
        let seen = Mutex<[String?]>([])
        await h.server.onAPIRequest {
            let held = try? store.read()?.accessToken
            seen.withLock { $0.append(held) }
        }

        _ = try await h.client.get("/api/app/me")

        let used = try #require(await h.server.apiCalls.first)
        #expect(seen.withLock { $0 } == [used])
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

    /// The refresh's grant had arrived when a new sign-in replaced the
    /// session: those who waited on it hear no verdict, never the end of the
    /// session that has just begun.
    @Test func aRefreshThatLandsAfterANewSessionBeganNeverSignsItOut() async throws {
        let refresher = ArrivedGrant()
        let store = InMemoryTokenStore(Tokens(accessToken: "old", refreshToken: "old-refresh", expiresAt: .distantPast))
        let session = AuthSession(store: store, refresher: refresher, onEnd: { Issue.record("ended the new session") })

        let waiting = Task { try await session.accessToken() }
        await refresher.gate.waitUntilEntered()
        #expect(await session.begin(TokenGrant(accessToken: "new", refreshToken: "new-refresh", expiresIn: 3600)))
        await refresher.gate.release()

        await #expect(throws: AuthError.unavailable) { try await waiting.value }
        #expect(try store.read()?.accessToken == "new")
        #expect(try await session.accessToken() == "new")
    }

    /// The same moment at a sign-out: there is no session left to keep.
    @Test func aRefreshThatLandsAfterTheSessionEndedIsSignedOut() async throws {
        let refresher = ArrivedGrant()
        let store = InMemoryTokenStore(Tokens(accessToken: "old", refreshToken: "old-refresh", expiresAt: .distantPast))
        let session = AuthSession(store: store, refresher: refresher)

        let waiting = Task { try await session.accessToken() }
        await refresher.gate.waitUntilEntered()
        await session.end()
        await refresher.gate.release()

        await #expect(throws: AuthError.signedOut) { try await waiting.value }
        #expect(try store.read() == nil)
    }
}

/// The auth server's grant, held until the test lets it through whether or
/// not the refresh was called off meanwhile.
private struct ArrivedGrant: TokenRefreshing {
    let gate = ManualGate()

    func refresh(_: String) async -> TokenGrant {
        await gate.wait()
        return TokenGrant(accessToken: "refreshed", refreshToken: "refreshed-refresh", expiresIn: 3600)
    }
}
