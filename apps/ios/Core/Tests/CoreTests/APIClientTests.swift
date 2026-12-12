import Core
import Foundation
import Testing

/// The client's half of the session rules (the dashboard's `authorizedFetch`
/// tests) and its typed answers.
struct APIClientTests {
    @Test func aBodyThatDoesNotEncodeIsNeverSentAsAnEmptyWrite() async throws {
        let h = Harness()
        try await h.signIn()
        let before = await h.server.apiCalls.count

        await #expect(throws: APIError.unencodableBody) {
            // JSON has no NaN.
            _ = try await h.client.post("/api/app/series/1/marks", json: ["value": Double.nan])
        }
        await #expect(throws: APIError.unencodableBody) {
            _ = try await h.client.put("/api/app/me/watch-providers", json: ["value": Double.infinity])
        }
        #expect(await h.server.apiCalls.count == before)
    }

    @Test func concurrentUnauthorizedAnswersShareOneRefreshAndRetryWithTheNewToken() async throws {
        let h = Harness()
        // Not expired, but the API refuses it.
        let stale = try await h.signIn(validFor: 3600, accessValid: false)
        await h.server.hold(.unauthorized, until: 2)
        await h.server.hold(.token, until: 2)

        async let first = h.client.get("/api/app/me")
        async let second = h.client.get("/api/app/me")
        let statuses = try await [first.status, second.status]

        #expect(statuses == [200, 200])
        #expect(await h.server.tokenCalls == 1)
        let calls = await h.server.apiCalls
        #expect(calls.count == 4)
        #expect(!calls.suffix(2).contains(stale.accessToken))
    }

    @Test func aRefusedTokenThatWasAlreadyReplacedIsNotRefreshedAgain() async throws {
        let h = Harness()
        let stale = try await h.signIn(validFor: 3600, accessValid: false)
        _ = try await h.client.get("/api/app/me")
        #expect(await h.server.tokenCalls == 1)

        let renewed = try await h.session.renew(rejected: stale.accessToken)

        #expect(renewed != stale.accessToken)
        #expect(await h.server.tokenCalls == 1)
    }

    @Test(arguments: [FakeServer.TokenAnswer.json500, .timeout, .network])
    func anAuthOutageOnA401FailsVisiblyKeepsTheSessionAndTheNextAttemptRecovers(_ outage: FakeServer.TokenAnswer) async throws {
        let h = Harness()
        let stale = try await h.signIn(validFor: 3600, accessValid: false)
        await h.server.answerToken(with: outage)

        await #expect(throws: APIError.authUnavailable) {
            try await h.client.get("/api/app/me")
        }
        #expect(try h.store.read() == stale)

        await h.server.answerToken(with: .issue)
        let response = try await h.client.get("/api/app/me")

        #expect(response.status == 200)
        let calls = await h.server.apiCalls
        #expect(calls.count == 3)
        #expect(calls[1] == stale.accessToken)
        #expect(calls[2] != stale.accessToken)
    }

    @Test func anExpiredTokenWithTheAuthServerDownNeverCallsTheAPI() async throws {
        let h = Harness()
        try await h.signIn(validFor: -60)
        await h.server.answerToken(with: .timeout)

        await #expect(throws: APIError.authUnavailable) {
            try await h.client.get("/api/app/me")
        }
        #expect(await h.server.apiCalls.isEmpty)
        #expect(try h.store.read() != nil)
    }

    @Test func invalidGrantOnA401EndsTheSession() async throws {
        let h = Harness()
        try await h.signIn(validFor: 3600, accessValid: false)
        await h.server.answerToken(with: .invalidGrant)

        await #expect(throws: APIError.signedOut) {
            try await h.client.get("/api/app/me")
        }
        #expect(try h.store.read() == nil)
    }

    @Test func retriesOnlyOnceASecond401GoesBackToTheCaller() async throws {
        let h = Harness()
        try await h.signIn(validFor: 3600, accessValid: false)
        // Every token is refused, the fresh one too.
        await h.server.answerAPI { _ in (401, [:], Data()) }

        await #expect(throws: APIError.unauthorized) {
            try await h.client.get("/api/app/me")
        }
        #expect(await h.server.apiCalls.count == 2)
        #expect(await h.server.tokenCalls == 1)
    }

    @Test func a401AccountGoneSignsOutWithoutARefresh() async throws {
        let h = Harness()
        try await h.signIn()
        await h.server.answerAPI { _ in (401, ["Content-Type": "application/json"], Data(#"{"error":"AccountGone"}"#.utf8)) }

        await #expect(throws: APIError.signedOut) {
            try await h.client.get("/api/app/me")
        }
        #expect(await h.server.tokenCalls == 0)
        #expect(await h.server.apiCalls.count == 1)
        #expect(try h.store.read() == nil)
        await #expect(throws: AuthError.signedOut) {
            try await h.session.accessToken()
        }
    }

    @Test func aRetried401AccountGoneSignsOut() async throws {
        let h = Harness()
        try await h.signIn(validFor: 3600, accessValid: false)
        await h.server.answerAPI { _ in (401, [:], Data(#"{"error":"AccountGone"}"#.utf8)) }

        await #expect(throws: APIError.signedOut) {
            try await h.client.get("/api/app/me")
        }
        #expect(await h.server.tokenCalls == 1)
        #expect(try h.store.read() == nil)
    }

    @Test func everyRequestCarriesTheBuildHeadersAndTheBearer() async throws {
        let h = Harness()
        let tokens = try await h.signIn()

        _ = try await h.client.get("/api/app/me")

        let request = try #require(await h.server.requests.last)
        #expect(request.url?.absoluteString == "https://\(FakeServer.apiHost)/api/app/me")
        #expect(request.value(forHTTPHeaderField: "x-client-platform") == "ios")
        #expect(request.value(forHTTPHeaderField: "x-client-version") == "42")
        #expect(request.value(forHTTPHeaderField: "Authorization") == "Bearer \(tokens.accessToken)")
        #expect(request.value(forHTTPHeaderField: "If-None-Match") == nil)
    }

    @Test func a304IsASuccessWithNoBody() async throws {
        let h = Harness()
        try await h.signIn()
        await h.server.answerAPI { _ in (304, ["ETag": #""v1""#], Data()) }

        let response = try await h.client.get("/api/app/me", ifNoneMatch: #""v1""#)

        #expect(response.isNotModified)
        #expect(response.body.isEmpty)
        #expect(await h.server.requests.last?.value(forHTTPHeaderField: "If-None-Match") == #""v1""#)
    }

    @Test func an426AsksForAnUpdate() async throws {
        let h = Harness()
        try await h.signIn()
        await h.server.answerAPI { _ in (426, [:], Data()) }

        await #expect(throws: APIError.upgradeRequired) {
            try await h.client.get("/api/app/me")
        }
    }

    @Test(arguments: [
        ("120", Duration?.some(.seconds(120))),
        ("Fri, 04 Dec 2026 12:05:00 GMT", .seconds(300)),
        ("soon", nil),
    ])
    func a503CarriesItsRetryAfter(_ header: String, _ expected: Duration?) async throws {
        let h = Harness()
        try await h.signIn()
        await h.server.answerAPI { _ in (503, ["Retry-After": header], Data()) }

        await #expect(throws: APIError.serviceUnavailable(retryAfter: expected)) {
            try await h.client.get("/api/app/me")
        }
    }

    @Test func aDroppedConnectionIsATransportError() async throws {
        let h = Harness()
        try await h.signIn()
        await h.server.failAPI(with: URLError(.notConnectedToInternet))

        await #expect(throws: APIError.transport(.notConnectedToInternet)) {
            try await h.client.get("/api/app/me")
        }
        #expect(try h.store.read() != nil)
    }
}
