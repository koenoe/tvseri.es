import Core
import Foundation
import Synchronization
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
        let meBody = try Contract.data("app/search-me/handle.json")
        await h.server.answerAPI { request in
            if request.url?.path() == "/api/app/search/me" {
                return (200, [:], meBody)
            }
            return (404, [:], Data())
        }

        let model = h.model()
        let session = makeSession(defaults: h.defaults)
        session.updateQuery("@juno", model: model)
        await session.settle()

        #expect(session.members.map(\.username) == ["juno"])
        let publicCalls = await h.server.requests.filter { $0.url?.path() == "/api/app/search" }
        #expect(publicCalls.isEmpty)
        let announcement = SearchSession.announcement(for: try #require(session.results), memberCount: session.members.count)
        #expect(announcement == "1 member")

        // The members a handle found are the signed-in member's to see.
        session.syncAuthScope(signedIn: false)
        #expect(session.members.isEmpty)
    }

    /// 577b8481c: a slow answer landing after a newer query's.
    @Test func anAnswerToAnOlderQueryNeverReplacesTheNewerOnes() async throws {
        let h = Harness()
        let slow = try Fixture.data("app/search/results.json") { $0["query"] = "slow" }
        let fast = try Fixture.data("app/search/results.json") { $0["query"] = "fast" }
        await h.server.answerAPI { request in
            (200, [:], request.url?.query()?.contains("q=slow") == true ? slow : fast)
        }
        let (first, second) = (ManualGate(), ManualGate())
        let arrived = Mutex(0)
        await second.release()
        await h.server.onAPIRequest {
            await (arrived.withLock { $0 += 1; return $0 } == 1 ? first : second).wait()
        }

        let model = h.model()
        let session = makeSession(defaults: h.defaults)
        session.updateQuery("slow", model: model)
        await first.waitUntilEntered()
        session.updateQuery("fast", model: model)
        await second.waitUntilEntered()
        await first.release()
        await session.settle()

        #expect(session.query == "fast")
        #expect(session.results?.query == "fast")
    }

    /// Signed out, "Nothing for “@koen”" read as if nobody had that handle.
    @Test(arguments: ["@k", "@koen"])
    func handleQueryWhenSignedOutAsksForASignInAndRequestsNothing(_ query: String) async throws {
        let h = Harness()
        let model = h.model()
        let session = makeSession(defaults: h.defaults)
        session.updateQuery(query, model: model)
        await session.settle()

        #expect(session.asksSignIn)
        #expect(!session.showsRecents)
        #expect(session.results == nil)
        session.submitImmediately(model: model, openTopOnArrive: true)
        await session.settle()
        #expect(await h.server.requests.filter { $0.url?.path().hasPrefix("/api/app/search") == true }.isEmpty)

        session.updateQuery("", model: model)
        #expect(!session.asksSignIn)
    }

    /// They may have signed up, or changed their handle, since.
    @Test func aHandleNobodyHadIsAskedAgain() async throws {
        let h = Harness()
        try await h.signIn()
        await h.server.answerAPI { _ in (200, [:], Data(#"{"members":[]}"#.utf8)) }
        let model = h.model()
        let session = makeSession(defaults: h.defaults)
        var heard: [String?] = []
        session.onSearchResults = { heard.append($0.status) }
        session.updateQuery("@Koen", model: model)
        await session.settle()
        #expect(session.results?.status == "Nothing for “@Koen”")
        #expect(heard == ["Nothing for “@Koen”"], "VoiceOver says it as typed too")

        session.clear()
        await h.server.answerAPI { _ in (200, [:], Data(#"{"members":[{"id":"u1","username":"koen"}]}"#.utf8)) }
        session.updateQuery("@koen", model: model)
        await session.settle()
        #expect(session.members.map(\.username) == ["koen"])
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

    /// The web's Enter (`session.ts`): the first cell as drawn opens, a
    /// person when People come first.
    @Test func returnOpensTheFirstResultAsDrawnPeopleFirstToo() async throws {
        let h = Harness()
        let peopleFirst = Data("""
        {
          "first": "people",
          "people": [{ "id": 1, "image": "", "knownFor": "The Bear", "name": "Jeremy Allen White", "role": "" }],
          "query": "jeremy",
          "series": [{ "id": 136315, "poster": "", "title": "The Bear", "year": "2022" }],
          "status": null
        }
        """.utf8)
        await h.server.answerAPI { _ in (200, [:], peopleFirst) }

        let model = h.model()
        let session = makeSession(defaults: h.defaults)
        var opened: [SearchSession.Top] = []
        session.onEnterAheadMatch = { opened.append($0) }
        session.updateQuery("jeremy", model: model)
        await session.settle()

        guard case let .person(person) = session.topResult else {
            Issue.record("People first: the person is the top result")
            return
        }
        #expect(person.id == 1)
        session.submitImmediately(model: model, openTopOnArrive: true)
        await session.settle()
        #expect(opened.count == 1)
    }

    /// "Nothing for …" says what was typed, as typed (the web's `nothingFor`
    /// on the shown query), never the server's lower-cased key.
    @Test func nothingForSaysTheQueryAsTyped() async throws {
        let h = Harness()
        let nothing = Data("""
        {"first":"series","people":[],"query":"zzz bear","series":[],"status":"Nothing for “zzz bear”"}
        """.utf8)
        await h.server.answerAPI { _ in (200, [:], nothing) }

        let model = h.model()
        let session = makeSession(defaults: h.defaults)
        session.updateQuery("ZZZ  Bear", model: model)
        await session.settle()

        #expect(session.results?.status == "Nothing for “ZZZ  Bear”")
    }

    @Test func returningToLastSubmittedKeyCancelsPendingDebounceTask() async throws {
        let h = Harness()
        let resultsBody = try Contract.data("app/search/results.json")
        await h.server.answerAPI { _ in (200, [:], resultsBody) }

        let model = h.model()
        let session = SearchSession(defaults: h.defaults, debounce: .milliseconds(40), ghostDelay: .seconds(5), staleDelay: .seconds(5))
        session.updateQuery("bear", model: model)
        await session.settle()
        #expect(session.results?.series.isEmpty == false)

        // Backspace to "bea" then quickly restore "bear" before debounce fires.
        session.updateQuery("bea", model: model)
        session.updateQuery("bear", model: model)
        // Past the debounce: that nothing was asked leaves no event to wait for.
        try await Task.sleep(for: .milliseconds(70))
        await session.settle()
        #expect(await h.server.requests.map { $0.url?.query() ?? "" } == ["q=bear"])
        #expect(session.results?.series.isEmpty == false)
    }
}
