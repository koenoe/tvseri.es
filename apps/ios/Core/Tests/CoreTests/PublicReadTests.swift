import Core
import Foundation
import Testing

/// What anyone may read (the series page, seasons, episodes, search) works
/// signed out, like the website, and is always asked without a token: the
/// answer is the same for everyone and the CDN keeps only tokenless ones.
/// The member's marks come from the `…/me` routes.
struct PublicReadTests {
    private let body = Data(#"{"text":"hello"}"#.utf8)

    @Test func signedOutAPublicReadGoesWithoutAnAuthorizationHeader() async throws {
        let h = Harness()
        let body = body
        await h.server.answerAPI { _ in (200, [:], body) }

        let response = try await h.client.get("/api/app/series/1", access: .public)

        #expect(response.status == 200)
        let request = try #require(await h.server.requests.last)
        #expect(request.value(forHTTPHeaderField: "Authorization") == nil)
        #expect(request.value(forHTTPHeaderField: "x-client-platform") == "ios")
        #expect(await h.server.tokenCalls == 0)
    }

    @Test func signedInAPublicReadStillGoesWithoutTheBearer() async throws {
        let h = Harness()
        try await h.signIn(validFor: -60)
        let body = body
        await h.server.answerAPI { _ in (200, [:], body) }

        _ = try await h.client.get("/api/app/series/1", access: .public)

        #expect(await h.server.requests.last?.value(forHTTPHeaderField: "Authorization") == nil)
        // Nor does it renew an expired token it doesn't need.
        #expect(await h.server.tokenCalls == 0)
    }

    @Test func signedOutAMembersReadStillNeedsASession() async throws {
        let h = Harness()

        await #expect(throws: APIError.signedOut) {
            try await h.client.get("/api/app/me")
        }
        #expect(await h.server.apiCalls.isEmpty)
    }

    @Test func aMissingSeriesIsNotFoundAndDropsWhatWasKept() async throws {
        let h = Harness()
        let body = body
        await h.server.answerAPI { _ in (200, ["ETag": #""v1""#], body) }
        struct Greeting: Decodable, Sendable { let text: String }
        let screen = Screen<Greeting>(key: "series-1", path: "/api/app/series/1", access: .public)
        _ = try await h.services.screens.load(screen)
        #expect(h.services.screens.stored(screen) != nil)

        await h.server.answerAPI { _ in (404, [:], Data(#"{"error":"NotFound"}"#.utf8)) }
        // Past the window in which a public answer stands without asking.
        h.clock.advance(by: ScreenLoader.publicFreshness + 1)
        await #expect(throws: LoadError.api(.notFound)) {
            try await h.services.screens.load(screen)
        }
        #expect(h.services.screens.stored(screen) == nil)
    }
}
