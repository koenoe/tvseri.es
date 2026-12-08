import Core
import Foundation
import Testing

@MainActor
struct SearchSessionTests {
    private func makeSession(defaults: UserDefaults) -> SearchSession {
        SearchSession(defaults: defaults, debounce: .zero, ghostDelay: .seconds(5), staleDelay: .seconds(5))
    }

    @Test func normalizesWhitespaceCaseAndValidatesHandlesStrictly() {
        #expect(SearchSession.normalizedKey("   The   Bear  ") == "the bear")
        #expect(SearchSession.normalizedKey("@") == "")
        #expect(SearchSession.normalizedKey("   @   ") == "")
        #expect(SearchSession.normalizedKey("  @Koen ") == "@koen")

        #expect(SearchSession.isValidHandleQuery("@koen"))
        #expect(SearchSession.isValidHandleQuery("@koen-2"))
        #expect(!SearchSession.isValidHandleQuery("@ab")) // < 3 chars
        #expect(!SearchSession.isValidHandleQuery("@mr.robot")) // no dots
        #expect(!SearchSession.isValidHandleQuery("@user_name")) // no underscores
        #expect(!SearchSession.isValidHandleQuery("@-bad")) // no leading hyphen
        #expect(!SearchSession.isValidHandleQuery("@bad--handle")) // no double hyphen
    }

    @Test func clampsQueryCachesHitsAndClearsStaleOnError() async throws {
        let h = Harness()
        let resultsBody = try Contract.data("app/search/results.json")
        await h.server.answerAPI { request in
            if request.url?.path() == "/api/app/search" {
                return (200, [:], resultsBody)
            }
            return (404, [:], Data())
        }

        let model = h.model()
        let session = makeSession(defaults: h.defaults)

        // 100-char clamp
        session.updateQuery(String(repeating: "x", count: 140), model: model)
        #expect(session.query.count == SearchSession.maxQueryLength)
        await session.settle()

        // Fresh search populates cache
        session.updateQuery("the bear", model: model)
        await session.settle()
        #expect(session.results != nil)
        #expect(!session.showsRecents)
        let callsAfterFirst = await h.server.requests.filter { $0.url?.path() == "/api/app/search" }.count

        // Re-typing the same normalised query hits in-memory cache (zero extra requests).
        session.updateQuery("  THE   BEAR ", model: model)
        await session.settle()
        let callsAfterCacheHit = await h.server.requests.filter { $0.url?.path() == "/api/app/search" }.count
        #expect(callsAfterCacheHit == callsAfterFirst)

        // Network failure clears stale results so they never linger under the error banner.
        await h.server.failAPI(with: URLError(.notConnectedToInternet))
        session.updateQuery("severance", model: model)
        await session.settle()
        #expect(session.results == nil)
        #expect(session.failedQuery == "severance")

        // Retry busts cache and recovers.
        await h.server.answerAPI { _ in (200, [:], resultsBody) }
        session.retry(model: model)
        await session.settle()
        #expect(session.failedQuery == nil)
        #expect(session.results != nil)
    }

    @Test func handleQueryWhenSignedInCallsOnlySearchMe() async throws {
        let h = Harness()
        try await h.signIn()
        let meBody = Data("""
        {
          "members": [
            { "id": "u1", "username": "koen" }
          ],
          "watchedIds": [136315]
        }
        """.utf8)
        await h.server.answerAPI { request in
            if request.url?.path() == "/api/app/search/me" {
                return (200, [:], meBody)
            }
            return (404, [:], Data())
        }

        let model = h.model()
        let session = makeSession(defaults: h.defaults)
        session.updateQuery("@koen", model: model)
        await session.settle()

        #expect(session.members.map(\.username) == ["koen"])
        #expect(session.watchedIds == [136315])
        let publicCalls = await h.server.requests.filter { $0.url?.path() == "/api/app/search" }
        #expect(publicCalls.isEmpty)
    }

    @Test func recentSeriesAreScopedByAuthStateAndMemberRecentsClearIndependently() {
        let h = Harness()
        let session = makeSession(defaults: h.defaults)

        // Signed-out recents
        session.syncAuthScope(signedIn: false)
        session.recordRecent(id: 1, title: "Signed Out Show", poster: "", year: "2024")
        #expect(session.recent.map(\.id) == [1])

        // Switch to signed-in scope -> separate list
        session.syncAuthScope(signedIn: true)
        #expect(session.recent.isEmpty)
        for id in 10...15 {
            session.recordRecent(id: id, title: "Show \(id)", poster: "", year: "2025")
        }
        #expect(session.recent.map(\.id) == [15, 14, 13, 12])

        // Clearing member recents leaves signed-out recents intact
        SearchSession.clearMemberRecent(from: h.defaults)
        let freshSignedIn = makeSession(defaults: h.defaults)
        freshSignedIn.syncAuthScope(signedIn: true)
        #expect(freshSignedIn.recent.isEmpty)

        freshSignedIn.syncAuthScope(signedIn: false)
        #expect(freshSignedIn.recent.map(\.id) == [1])
    }

    @Test func topSeriesResultIgnoresPeopleFirstResults() async throws {
        let h = Harness()
        let peopleFirst = Data("""
        {
          "first": "people",
          "people": [{ "id": 1, "image": "", "name": "Jeremy Allen White", "role": "" }],
          "query": "jeremy",
          "series": [{ "id": 136315, "poster": "", "title": "The Bear", "year": "2022" }],
          "status": null
        }
        """.utf8)
        await h.server.answerAPI { _ in (200, [:], peopleFirst) }

        let model = h.model()
        let session = makeSession(defaults: h.defaults)
        var opened: [Int] = []
        session.onEnterAheadMatch = { opened.append($0.id) }
        session.updateQuery("jeremy", model: model)
        await session.settle()

        #expect(session.topSeriesResult == nil)
        session.submitImmediately(model: model, openTopOnArrive: true)
        await session.settle()
        #expect(opened.isEmpty)
    }
}
