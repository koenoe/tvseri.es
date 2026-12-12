import Core
import Foundation
import Testing

/// Search asks the server as anyone does, signed in or out, and keeps nothing
/// on the device: a query's answer is only for the moment it was typed.
@MainActor
struct SearchTests {
    @Test func aQueryIsAskedPubliclyAndDecodesTheResults() async throws {
        let h = Harness()
        let body = try Contract.data("app/search/results.json")
        await h.server.answerAPI { _ in (200, [:], body) }

        let results = try await h.model().search("the bear & co")

        #expect(!results.series.isEmpty)
        let request = try #require(await h.server.requests.last)
        let url = try #require(request.url)
        let query = URLComponents(url: url, resolvingAgainstBaseURL: false)?.queryItems
        #expect(url.path() == "/api/app/search")
        #expect(query == [URLQueryItem(name: "q", value: "the bear & co")])
        #expect(request.value(forHTTPHeaderField: "Authorization") == nil)
    }

    @Test func nothingFoundCarriesTheServersStatusLine() async throws {
        let h = Harness()
        let body = try Contract.data("app/search/nothing.json")
        await h.server.answerAPI { _ in (200, [:], body) }

        let results = try await h.model().search("zzz")

        #expect(results.series.isEmpty && results.people.isEmpty)
        #expect(results.status != nil)
    }
}
