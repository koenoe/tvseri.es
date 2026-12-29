@testable import Core
import Foundation
import Observation
import Synchronization
import Testing

/// The welcome's run: its words and grids from the server, Show more
/// appending pages, and the picks following the tiles' states after a mark.
@MainActor
struct WelcomeSessionTests {
    private func signedIn(_ answer: @escaping @Sendable (URLRequest) -> (Int, [String: String], Data)) async throws -> (Harness, AppModel) {
        let h = Harness()
        try await h.signIn()
        await h.server.answerAPI(answer)
        return (h, h.model())
    }

    /// A session on the contract's words: the grids are asked for its region.
    private static func worded() throws -> WelcomeSession {
        WelcomeSession(welcome: try JSONDecoder().decode(Welcome.self, from: Contract.data("app/welcome/new-member.json")))
    }

    private static func page(_ list: String, _ page: Int) throws -> Data {
        var json = try Fixture.object("app/welcome-suggestions/\(list).json")
        guard page > 1 else { return try JSONSerialization.data(withJSONObject: json) }
        var items = try #require(json["items"] as? [[String: Any]])
        // The next page: other series, and one the page before showed.
        items = items.enumerated().map { index, item in
            var copy = item
            if index > 0 { copy["seriesId"] = 900_000 + index }
            return copy
        }
        json["items"] = items
        json["nextPage"] = NSNull()
        json["top"] = NSNull()
        return try JSONSerialization.data(withJSONObject: json)
    }

    @Test func itLoadsTheWordsAndTheWatchingGridSideBySide() async throws {
        let welcome = try Contract.data("app/welcome/new-member.json")
        let watching = try Self.page("watching", 1)
        let (_, model) = try await signedIn { request in
            switch request.url?.path() {
            case "/api/app/welcome": (200, [:], welcome)
            case "/api/app/welcome/suggestions": (200, [:], watching)
            default: (404, [:], Data())
            }
        }
        let session = WelcomeSession()

        await session.load(model: model)

        #expect(session.welcome?.intro.title == "Welcome")
        #expect(session.flow.isOpening)
        #expect(session.grid(.watching).tiles.count == 12)
        #expect(session.grid(.watching).nextPage == 2)
        #expect(session.top?.title == "Pluribus")
        #expect(session.watchedList == .topRated)
    }

    /// Called off before its answer (the cover's first task, when a sheet
    /// was still leaving), a read hasn't failed: the next one reads on, and
    /// "couldn't be loaded" never shows between them (owner, 27 Dec).
    @Test func aLoadCalledOffIsNotAFailedOne() async throws {
        let welcome = try Contract.data("app/welcome/new-member.json")
        let watching = try Self.page("watching", 1)
        let (h, model) = try await signedIn { request in
            switch request.url?.path() {
            case "/api/app/welcome": (200, [:], welcome)
            case "/api/app/welcome/suggestions": (200, [:], watching)
            default: (404, [:], Data())
            }
        }
        let gate = ManualGate()
        await h.server.onAPIPath { if $0 == "/api/app/welcome" { await gate.wait() } }
        let session = WelcomeSession()

        let first = Task { await session.load(model: model) }
        await gate.waitUntilEntered()
        first.cancel()
        await gate.release()
        await first.value
        #expect(!session.failed)
        #expect(!session.grid(.watching).failed)

        await session.load(model: model)
        #expect(session.welcome != nil && !session.failed)
        #expect(session.grid(.watching).tiles.count == 12)
    }

    @Test func showMoreAppendsTheNextPageWithoutRepeatingATile() async throws {
        let first = try Self.page("top-rated", 1)
        let second = try Self.page("top-rated", 2)
        let (_, model) = try await signedIn { request in
            let page = URLComponents(url: request.url!, resolvingAgainstBaseURL: false)?.queryItems?.first { $0.name == "page" }?.value
            return (200, [:], page == "2" ? second : first)
        }
        let session = try Self.worded()

        await session.loadPage(.topRated, model: model)
        await session.loadPage(.topRated, model: model)
        await session.loadPage(.topRated, model: model)

        let grid = session.grid(.topRated)
        #expect(grid.tiles.count == 23)
        #expect(Set(grid.tiles.map(\.seriesId)).count == 23)
        #expect(grid.nextPage == nil)
    }

    /// A mark counts on the step its state's shelf says, wherever it was
    /// made: a season stop made in the watched step lands In progress, so it
    /// counts on Watching; All of it then moves it to Watched.
    @Test func aMarkCountsOnlyWhileItsStateSaysSo() throws {
        let page = try JSONDecoder().decode(WelcomeSuggestions.self, from: Contract.data("app/welcome-suggestions/top-rated.json"))
        let session = WelcomeSession()
        session.receive(page, list: .topRated, page: 1)
        let id = try #require(page.items.first?.seriesId)

        session.apply(WelcomeState(kind: .watching, label: "Up to S1"), to: id, in: .watched)
        #expect(session.count(.watched) == 0)
        #expect(session.count(.watching) == 1)
        #expect(session.grid(.topRated).tiles.first?.state?.label == "Up to S1")

        session.apply(WelcomeState(kind: .finished, label: "Seen it all"), to: id, in: .watched)
        #expect(session.count(.watched) == 1)
        #expect(session.count(.watching) == 0)

        session.apply(nil, to: id, in: .watched)
        #expect(session.count(.watched) == 0)
        #expect(session.grid(.topRated).tiles.first?.state == nil)
    }

    @Test func thePicksKeepTheOrderTheyWereMadeIn() throws {
        let page = try JSONDecoder().decode(WelcomeSuggestions.self, from: Contract.data("app/welcome-suggestions/watching.json"))
        let session = WelcomeSession()
        session.receive(page, list: .watching, page: 1)
        let ids = page.items.prefix(3).map(\.seriesId)

        session.apply(WelcomeState(kind: .watching, label: "Just started"), to: ids[2], in: .watching)
        session.apply(WelcomeState(kind: .watchlist, label: "Watchlist"), to: ids[0], in: .watching)
        session.apply(WelcomeState(kind: .watching, label: "Up to S02E05"), to: ids[1], in: .watching)
        session.apply(nil, to: ids[0], in: .watching)

        #expect(session.pickedTiles.map(\.seriesId) == [ids[2], ids[1]])
        #expect(session.count(.watching) == 2)
        #expect(session.standing(ids[1], on: .watched) == .held)
        #expect(session.standing(ids[0], on: .watched) == .unpicked)
    }

    /// A series finished or caught up from the watching step ("I'm up to"
    /// its last episode) is no pick of Watching's: by its shelf it counts on
    /// Watched, ticked there, so no series counts on both.
    @Test func aFinishedSeriesFromTheWatchingStepCountsOnWatched() throws {
        let page = try JSONDecoder().decode(WelcomeSuggestions.self, from: Contract.data("app/welcome-suggestions/watching.json"))
        let session = WelcomeSession()
        session.receive(page, list: .watching, page: 1)
        let ids = page.items.prefix(2).map(\.seriesId)

        session.apply(WelcomeState(kind: .finished, label: "Seen it all"), to: ids[0], in: .watching)
        session.apply(WelcomeState(kind: .upToDate, label: "Up to date"), to: ids[1], in: .watching)

        #expect(session.count(.watching) == 0)
        #expect(session.count(.watched) == 2)
        #expect(session.standing(ids[0], on: .watched) == .ticked)
        #expect(session.standing(ids[1], on: .watched) == .ticked)
    }

    @Test func statesAfterAMarkComeFromTheServer() async throws {
        let states = try Contract.data("app/welcome-states/member.json")
        let (h, model) = try await signedIn { _ in (200, [:], states) }
        let session = WelcomeSession()
        let shown = WelcomeSuggestions(
            items: [WelcomeTile(seriesId: 136_315, title: "The Bear"), WelcomeTile(seriesId: 1399, title: "Game of Thrones")],
            nextPage: nil,
            top: nil
        )
        session.receive(shown, list: .watching, page: 1)

        await session.refreshStates([136_315, 1399], in: .watching, model: model, expectedRevisions: [:])

        #expect(session.count(.watching) == 1)
        let request = try #require(await h.server.requests.last)
        let ids = URLComponents(url: try #require(request.url), resolvingAgainstBaseURL: false)?.queryItems?.first { $0.name == "ids" }?.value
        #expect(ids == "136315,1399")
    }

    @Test func aSearchShowsOnlyItsOwnLatestResults() async throws {
        let results = try Contract.data("app/welcome-suggestions/search.json")
        let (_, model) = try await signedIn { _ in (200, [:], results) }
        let session = try Self.worded()

        await session.search("  pluri ", for: .watching, model: model)
        guard case let .results(q, tiles) = session.searchState(.watching) else {
            Issue.record("no results")
            return
        }
        #expect(q == "pluri")
        #expect(tiles.count == 7)

        await session.search("", for: .watching, model: model)
        #expect(session.searchState(.watching) == .idle)
    }

    @Test func paintLandsDirectlyOnFinishSettingUpStepFromCache() async throws {
        let welcome = try Contract.data("app/welcome/new-member.json")
        let watching = try Self.page("watching", 1)
        let (_, model) = try await signedIn { request in
            switch request.url?.path() {
            case "/api/app/welcome": (200, [:], welcome)
            case "/api/app/welcome/suggestions": (200, [:], watching)
            default: (404, [:], Data())
            }
        }

        await WelcomeSession.prewarm(model: model, target: .watching)

        let session = WelcomeSession(at: .watching)
        session.paint(model: model)

        #expect(session.welcome != nil)
        #expect(!session.flow.isOpening)
        #expect(session.flow.part == .watching)
        #expect(session.grid(.watching).tiles.count == 12)
    }

    @Test func servicesChangedResetsWatchedListWhenOnYourServicesDisappears() async throws {
        let welcomeNoServices = try Contract.data("app/welcome/new-member.json")
        let watching = try Self.page("watching", 1)
        let (_, model) = try await signedIn { request in
            switch request.url?.path() {
            case "/api/app/welcome": (200, [:], welcomeNoServices)
            case "/api/app/welcome/suggestions": (200, [:], watching)
            default: (404, [:], Data())
            }
        }
        let session = WelcomeSession()
        session.watchedList = .onYourServices

        await session.servicesChanged(nil, model: model)

        #expect(session.watchedList == .topRated)
    }

    /// A services save that lands while Watched is on show: its grid reads
    /// for the new catalogue, and until then it is loading. It went blank:
    /// no ghost, no retry, until the member changed tab.
    @Test(arguments: [true, false])
    func aServicesSaveOnWatchedLeavesItsGridLoadedOrFailed(loads: Bool) async throws {
        let welcome = try Contract.data("app/welcome/new-member.json")
        let grid = try Self.page("top-rated", 1)
        let (_, model) = try await signedIn { request in
            switch request.url?.path() {
            case "/api/app/welcome": (200, [:], welcome)
            case "/api/app/welcome/suggestions": loads ? (200, [:], grid) : (500, [:], Data())
            default: (404, [:], Data())
            }
        }
        let session = WelcomeSession(welcome: try JSONDecoder().decode(Welcome.self, from: welcome), at: .watched)
        #expect(session.grid(.topRated).loading)

        await session.servicesChanged(ServicesEditorTests.page(selected: []), model: model)

        let shown = session.grid(session.watchedList)
        #expect(!shown.loading)
        #expect(shown.failed == !loads)
        #expect(shown.tiles.isEmpty == !loads)
        // A page already there stays the first: it never asks for the next.
        #expect(!loads || shown.nextPage == 2)
    }

    @Test func inSessionAnswerIsPreservedAcrossStalePagesAndSearch() async throws {
        let seriesJSON = try Contract.data("app/series/the-bear.json")
        let historyJSON = try Contract.data("app/series-history/new.json")
        let searchJSON = try Contract.data("app/welcome-suggestions/search.json")
        let (_, model) = try await signedIn { request in
            switch request.url?.path() {
            case "/api/app/series/136315": (200, [:], seriesJSON)
            case "/api/app/series/136315/history": (200, [:], historyJSON)
            case "/api/app/welcome/suggestions": (200, [:], searchJSON)
            default: (200, [:], Data(#"{"states":[]}"#.utf8))
            }
        }
        let session = try Self.worded()
        let initial = WelcomeSuggestions(
            items: [WelcomeTile(seriesId: 136_315, title: "The Bear")],
            nextPage: nil,
            top: nil
        )
        session.receive(initial, list: .watching, page: 1)

        let page = SeriesPage(id: 136_315, region: "GB", model: model)
        _ = await session.answer(.started, page: page, in: .watching, model: model)
        #expect(session.state(136_315)?.label == "Just started")

        // A stale page from another list carrying state: nil must not wipe the in-session answer.
        session.receive(initial, list: .topRated, page: 1)
        #expect(session.state(136_315)?.label == "Just started")
        #expect(session.grid(.topRated).tiles.first?.state?.label == "Just started")

        // Same for search results returning state: nil.
        await session.search("the bear", for: .watched, model: model)
        guard case let .results(_, items) = session.searchState(.watched) else {
            Issue.record("expected search results")
            return
        }
        #expect(items.first(where: { $0.seriesId == 136_315 })?.state?.label == "Just started")
    }

    @Test func welcomeExcerptCutsAtWholeSentenceNeverMidWord() {
        let long = "Pryce Cahill was headed for golf greatness when an on-course meltdown derailed his career. Now struggling to stay afloat, he goes all in to mentor Santi—a teenage phenom with immense potential—and discovers a second chance at life."
        #expect(
            Welcome.excerpt(long)
                == "Pryce Cahill was headed for golf greatness when an on-course meltdown derailed his career."
        )
        let short = "A young chef returns home to Chicago. He tries to save his family's sandwich shop."
        #expect(Welcome.excerpt(short) == short)
    }

    @Test func reAnsweringInAnotherStepUpdatesAnsweredStepAndTriggersObservation() throws {
        let page = try JSONDecoder().decode(WelcomeSuggestions.self, from: Contract.data("app/welcome-suggestions/watching.json"))
        let session = WelcomeSession()
        session.receive(page, list: .watching, page: 1)
        let id = try #require(page.items.first?.seriesId)

        session.apply(WelcomeState(kind: .watching, label: "Just started"), to: id, in: .watching)
        #expect(session.answeredIn[id] == .watching)
        #expect(session.count(.watching) == 1)
        #expect(session.count(.watched) == 0)

        let observedStateChange = Mutex(false)
        withObservationTracking {
            _ = session.count(.watched)
            _ = session.state(id)
        } onChange: {
            observedStateChange.withLock { $0 = true }
        }

        session.apply(WelcomeState(kind: .stopped, label: "Stopped after S2"), to: id, in: .watched)
        #expect(observedStateChange.withLock { $0 })
        #expect(session.answeredIn[id] == .watched)
        // A stop lands on Stopped: Watched counts it now, not Watching
        #expect(session.count(.watching) == 0)
        #expect(session.count(.watched) == 1)
        #expect(session.words(id, on: .watched) == .label)
        #expect(session.words(id, on: .watching) == .onWatched)
    }

    /// The re-review's case: on Watching, then All of it on Watched, then
    /// Undo. The read after the Undo reconciles in the step it put back, so
    /// the series is Watching's again, in Watching's words on Watched and
    /// left out of Watched's suggestions.
    @Test func undoPutsAnAnswerBackInTheStepItCameFrom() async throws {
        let seriesJSON = try Contract.data("app/series/the-bear.json")
        let historyJSON = try Contract.data("app/series-history/new.json")
        let markJSON = try Contract.data("app/series-marks/mark-episodes.json")
        let served = Mutex(#"{"kind":"up-to-date","label":"Up to date"}"#)
        let (_, model) = try await signedIn { request in
            switch request.url?.path() {
            case "/api/app/series/136315": (200, [:], seriesJSON)
            case "/api/app/series/136315/history": (200, [:], historyJSON)
            case "/api/app/series/136315/marks": (200, [:], markJSON)
            case "/api/app/welcome/states":
                (200, [:], Data(#"{"states":[{"seriesId":136315,"state":\#(served.withLock { $0 })}]}"#.utf8))
            default: (404, [:], Data())
            }
        }
        let session = try Self.worded()
        let tile = WelcomeTile(seriesId: 136_315, title: "The Bear")
        session.receive(WelcomeSuggestions(items: [tile], nextPage: nil, top: nil), list: .topRated, page: 1)
        session.apply(WelcomeState(kind: .watching, label: "Just started"), to: 136_315, in: .watching)

        let page = SeriesPage(id: 136_315, region: "GB", model: model)
        let result = try #require(await session.answer(.seenAll, page: page, in: .watched, model: model))
        try #require(!result.undo.isEmpty)
        served.withLock { $0 = #"{"kind":"watching","label":"Just started"}"# }
        await session.undo(result, page: page, in: .watched, model: model)

        #expect(session.answeredIn[136_315] == .watching)
        #expect(session.standing(136_315, on: .watching) == .ticked)
        #expect(session.words(136_315, on: .watched) == .onWatching)
        #expect(session.count(.watching) == 1)
        #expect(session.count(.watched) == 0)
        #expect(session.suggestions([tile], for: .watched).isEmpty)
    }

    /// A season stop on Watched posts one `stop-at`, lands on Stopped and
    /// counts on Watched; its Undo posts back exactly what the server
    /// offered (the marks and the stop taken back) and draws what was
    /// there before: nothing, or All of it picked first.
    @Test(arguments: [nil, WelcomeState(kind: .finished, label: "Seen it all")])
    func aStopIsOneWriteAndItsUndoIsTheServers(before: WelcomeState?) async throws {
        let seriesJSON = try Contract.data("app/series/the-bear.json")
        let historyJSON = try Contract.data("app/series-history/new.json")
        let markJSON = try Contract.data("app/series-marks/stop-at.json")
        let offered = try #require(JSONSerialization.jsonObject(with: markJSON) as? [String: Any])["undo"] as? [[String: Any]]
        let served = Mutex(#"{"kind":"stopped","label":"Stopped after S1"}"#)
        let (h, model) = try await signedIn { request in
            switch request.url?.path() {
            case "/api/app/series/136315": (200, [:], seriesJSON)
            case "/api/app/series/136315/history": (200, [:], historyJSON)
            case "/api/app/series/136315/marks": (200, [:], markJSON)
            case "/api/app/welcome/states":
                (200, [:], Data(#"{"states":[{"seriesId":136315,"state":\#(served.withLock { $0 })}]}"#.utf8))
            default: (404, [:], Data())
            }
        }
        let session = try Self.worded()
        let tile = WelcomeTile(seriesId: 136_315, title: "The Bear")
        session.receive(WelcomeSuggestions(items: [tile], nextPage: nil, top: nil), list: .topRated, page: 1)
        if let before { session.apply(before, to: 136_315, in: .watched) }

        let page = SeriesPage(id: 136_315, region: "GB", model: model)
        let result = try #require(await session.answer(.season(1), page: page, in: .watched, model: model))
        #expect(session.state(136_315)?.kind == .stopped)
        #expect(session.count(.watched) == 1)
        #expect(session.count(.watching) == 0)
        let stops = await h.server.requests(to: "/api/app/series/136315/marks")
        try #require(stops.count == 1)
        let posted = try #require(JSONSerialization.jsonObject(with: stops[0].httpBody ?? Data()) as? [String: Any])
        #expect(posted["kind"] as? String == "stop-at")
        #expect(result.toast == "Stopped The Bear at S02E03")
        // The server's Undo: what it unmarked restored, what it marked
        // taken off, and the stop put back as it was.
        #expect(result.undo.last == .prefs(.init(paused: .null)))
        #expect(result.undo.count == offered?.count)

        served.withLock { $0 = before.map { #"{"kind":"finished","label":"\#($0.label)"}"# } ?? "null" }
        await session.undo(result, page: page, in: .watched, model: model)
        let marks = await h.server.requests(to: "/api/app/series/136315/marks")
        let kinds = try marks.dropFirst().map { try #require(JSONSerialization.jsonObject(with: $0.httpBody ?? Data()) as? [String: Any])["kind"] as? String }
        #expect(kinds == offered?.map { $0["kind"] as? String })
        #expect(session.state(136_315) == before)
        #expect(session.count(.watched) == (before == nil ? 0 : 1))
    }

    /// Stopped part way at the last aired episode writes All of it, so it
    /// is drawn as All of it from the tap, never "Stopped after S05E09",
    /// while the write is still out; a stop before it is drawn as a stop.
    @Test(arguments: [
        (Episode.Ref(seasonNumber: 5, episodeNumber: 9), WelcomeState(kind: .finished, label: "Seen it all"), "mark-scope"),
        (Episode.Ref(seasonNumber: 5, episodeNumber: 8), WelcomeState(kind: .stopped, label: "Stopped after S05E08"), "stop-at"),
    ])
    func aStopAtTheLastAiredEpisodeIsDrawnAsAllOfIt(ref: Episode.Ref, drawn: WelcomeState, kind: String) async throws {
        let seriesJSON = try Contract.data("app/series/the-bear.json")
        let historyJSON = try Contract.data("app/series-history/new.json")
        let markJSON = try Contract.data("app/series-marks/stop-at.json")
        let gate = ManualGate()
        let (h, model) = try await signedIn { request in
            switch request.url?.path() {
            case "/api/app/series/136315": (200, [:], seriesJSON)
            case "/api/app/series/136315/history": (200, [:], historyJSON)
            case "/api/app/series/136315/marks": (200, [:], markJSON)
            default: (404, [:], Data())
            }
        }
        await h.server.onAPIPath { path in
            if path == "/api/app/series/136315/marks" { await gate.wait() }
        }
        let session = try Self.worded()
        let tile = WelcomeTile(seriesId: 136_315, title: "The Bear")
        session.receive(WelcomeSuggestions(items: [tile], nextPage: nil, top: nil), list: .topRated, page: 1)
        let page = SeriesPage(id: 136_315, region: "GB", model: model)
        // The card's picker reads the history before an episode is picked.
        _ = try await page.loadHistory()

        let answer = Task { await session.answer(.stoppedAt(ref), page: page, in: .watched, model: model) }
        await gate.waitUntilEntered()
        #expect(session.state(136_315) == drawn)
        #expect(session.standing(136_315, on: .watched) == .ticked)
        let posted = await h.server.requests(to: "/api/app/series/136315/marks")
        let posting = try #require(posted.last?.httpBody)
        let body = try #require(JSONSerialization.jsonObject(with: posting) as? [String: Any])
        #expect(body["kind"] as? String == kind)
        await gate.release()
        _ = await answer.value
    }

    @Test func servicesChangedFailureClearsWatchingLoadingAndMarksFailedWhenEmpty() async throws {
        let (_, model) = try await signedIn { _ in (500, [:], Data()) }
        let session = WelcomeSession()

        await session.servicesChanged(nil, model: model)

        let grid = session.grid(.watching)
        #expect(!grid.loading)
        #expect(grid.failed)
    }

    /// Every sequence starts with a tap and ends with Remove. Both a
    /// suspended history read and a mark already accepted need covering.
    @Test(arguments: [false, true], [WelcomeAnswer.seenAll, .started, .season(1)])
    func removingDuringAnAnswerLeavesNothingSaved(writing: Bool, answer: WelcomeAnswer) async throws {
        let gate = ManualGate()
        let (h, model) = try await answerModel()
        let tile = WelcomeTile(seriesId: 136_315, title: "The Bear")
        let path = "/api/app/series/\(tile.seriesId)/"
        await h.server.onAPIPath { url in
            if url == path + (writing ? "marks" : "history") { await gate.wait() }
        }
        let session = try Self.worded()
        session.receive(WelcomeSuggestions(items: [tile], nextPage: nil, top: nil), list: .topRated, page: 1)
        func tap(_ choice: WelcomeAnswer) -> Task<SeriesStore.PressResult?, Never> {
            let page = SeriesPage(id: tile.seriesId, region: "GB", model: model)
            return Task { await session.answer(choice, page: page, in: .watched, model: model) }
        }
        let first = tap(answer)
        await gate.waitUntilEntered()
        let last = tap(.remove)
        try await waitUntil { await session.state(tile.seriesId) == nil }
        await gate.release()
        let superseded = await first.value
        _ = await last.value
        #expect(superseded == nil)
        let writes = try await h.server.requests(to: path + "marks").map { request in
            let data = try #require(request.httpBody)
            let body = try #require(JSONSerialization.jsonObject(with: data) as? [String: Any])
            return try #require(body["kind"] as? String)
        }
        if writing {
            #expect(writes.last == "unmark-scope")
        } else {
            #expect(writes.isEmpty)
        }
        #expect(session.state(tile.seriesId) == nil)
    }

    /// A stop's dates are the server's, so its history is read again. That
    /// answer holds the stop, and Remove plans from it.
    @Test func removingAStopOnceItsHistoryWasReadAgainTakesItBack() async throws {
        let (h, model) = try await answerModel()
        let tile = WelcomeTile(seriesId: 136_315, title: "The Bear")
        let path = "/api/app/series/\(tile.seriesId)/"
        let session = try Self.worded()
        session.receive(WelcomeSuggestions(items: [tile], nextPage: nil, top: nil), list: .topRated, page: 1)
        let page = SeriesPage(id: tile.seriesId, region: "GB", model: model)
        #expect(await session.answer(.season(1), page: page, in: .watched, model: model)?.outcome == .saved)
        let read = try JSONDecoder().decode(SeriesHistory.self, from: Contract.data("app/series-history/partway.json"))
        try await waitUntil { await page.history == read }
        _ = await session.answer(.remove, page: page, in: .watched, model: model)
        let last = try #require(await h.server.requests(to: path + "marks").last?.httpBody)
        let body = try #require(JSONSerialization.jsonObject(with: last) as? [String: Any])
        #expect(body["kind"] as? String == "unmark-scope")
        #expect(session.state(tile.seriesId) == nil)
    }

    @Test(arguments: [false, true])
    func anOldUndoCannotOvertakeTheNextChoice(undoFirst: Bool) async throws {
        let gate = ManualGate()
        let (h, model) = try await answerModel()
        let tile = WelcomeTile(seriesId: 136_315, title: "The Bear")
        let session = try Self.worded()
        session.receive(WelcomeSuggestions(items: [tile], nextPage: nil, top: nil), list: .topRated, page: 1)
        let page = SeriesPage(id: tile.seriesId, region: "GB", model: model)
        let first = try #require(await session.answer(.started, page: page, in: .watching, model: model))
        let marks = "/api/app/series/\(tile.seriesId)/marks"
        await h.server.onAPIPath { url in
            if url == marks { await gate.wait() }
        }
        func undo() -> Task<SeriesStore.PressResult?, Never> {
            Task { await session.undo(first, page: page, in: .watching, model: model) }
        }
        func next() -> Task<SeriesStore.PressResult?, Never> {
            Task { await session.answer(.seenAll, page: page, in: .watched, model: model) }
        }
        let earlier = undoFirst ? undo() : next()
        await gate.waitUntilEntered()
        let later = undoFirst ? next() : undo()
        if undoFirst {
            try await waitUntil { await session.state(tile.seriesId)?.kind == .finished }
        } else {
            await Task.yield()
        }
        await gate.release()
        let a = await earlier.value
        let b = await later.value
        #expect((undoFirst ? a : b) == nil)
        #expect((undoFirst ? b : a)?.outcome == .saved)
        #expect(session.state(tile.seriesId)?.kind == .finished)
        let requests = await h.server.requests(to: marks)
        #expect(requests.count == (undoFirst ? 3 : 2))
    }

    @Test func failedUndoReturnsWithoutReadingTheStatesAgain() async throws {
        let (h, model) = try await answerModel()
        let session = try Self.worded()
        let tile = WelcomeTile(seriesId: 136_315, title: "The Bear")
        session.receive(WelcomeSuggestions(items: [tile], nextPage: nil, top: nil), list: .topRated, page: 1)
        let page = SeriesPage(id: tile.seriesId, region: "GB", model: model)
        let answer = try #require(await session.answer(.started, page: page, in: .watching, model: model))
        let states = "/api/app/welcome/states"
        try await waitUntil { await h.server.requests(to: states).count == 1 }
        await h.server.answerAPI { _ in (400, [:], Data()) }
        let failed = await session.undo(answer, page: page, in: .watching, model: model)
        #expect(failed?.outcome == .failed(savedSome: false))
        #expect(await h.server.requests(to: states).count == 1)
        #expect(session.state(tile.seriesId)?.kind == .watching)
    }

    /// Just started marks the first episode and unmarks the second.
    /// The second command fails, so the server still has both.
    @Test func anAnswerThatOnlyPartlySavesReadsTheTileAgain() async throws {
        let mark = try Contract.data("app/series-marks/mark-episodes.json")
        let states = Data(#"{"states":[{"seriesId":136315,"state":{"kind":"watching","label":"Up to S01E02"}}]}"#.utf8)
        let writes = Mutex(0)
        let (_, model) = try await signedIn { request in
            switch request.url?.lastPathComponent {
            case "marks":
                let first = writes.withLock { $0 += 1; return $0 == 1 }
                return first ? (200, [:], mark) : (400, [:], Data())
            case "states": return (200, [:], states)
            default: return (404, [:], Data())
            }
        }
        let tile = WelcomeTile(seriesId: 136_315, title: "The Bear")
        let session = try Self.worded()
        session.receive(WelcomeSuggestions(items: [tile], nextPage: nil, top: nil), list: .topRated, page: 1)
        var history = try JSONDecoder().decode(SeriesHistory.self, from: Contract.data("app/series-history/new.json"))
        history.seasons[0].episodes[1].mark = .undated
        model.seriesStore.seed(tile.seriesId, history: history)
        let page = SeriesPage(id: tile.seriesId, region: "GB", model: model)
        let failed = await session.answer(.started, page: page, in: .watching, model: model)
        #expect(failed?.outcome == .failed(savedSome: true))
        try await waitUntil { await session.state(tile.seriesId)?.label == "Up to S01E02" }
    }

    /// The history follows the marks, as the server's does.
    private func answerModel() async throws -> (Harness, AppModel) {
        let untouched = try Contract.data("app/series-history/new.json")
        let marked = try Contract.data("app/series-history/partway.json")
        let isMarked = Mutex(false)
        let mark = try Contract.data("app/series-marks/mark-episodes.json")
        return try await signedIn { request in
            switch request.url?.lastPathComponent {
            case "history":
                return (200, [:], isMarked.withLock { $0 } ? marked : untouched)
            case "marks":
                let body = request.httpBody.map { String(decoding: $0, as: UTF8.self) } ?? ""
                isMarked.withLock { $0 = !body.contains("unmark-") }
                return (200, [:], mark)
            case "states":
                return (200, [:], Data(#"{"states":[]}"#.utf8))
            default:
                return (404, [:], Data())
            }
        }
    }

    @Test func answerReturnsFailedResultWhenHistoryFailsToLoad() async throws {
        let (_, model) = try await signedIn { _ in (500, [:], Data()) }
        let session = WelcomeSession()
        let initial = WelcomeSuggestions(
            items: [WelcomeTile(seriesId: 136_315, title: "The Bear")],
            nextPage: nil,
            top: nil
        )
        session.receive(initial, list: .watching, page: 1)

        let page = SeriesPage(id: 136_315, region: "GB", model: model)
        let result = await session.answer(.started, page: page, in: .watching, model: model)

        #expect(result?.outcome == .failed(savedSome: false))
        #expect(session.state(136_315) == nil)
    }
}
