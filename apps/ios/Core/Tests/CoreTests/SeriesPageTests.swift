@testable import Core
import Foundation
import Synchronization
import Testing

/// The series page signed out: the series, then the season its wall opens
/// on, each painted from the device first and revalidated.
@MainActor
struct SeriesPageTests {
    private func answerContract(_ h: Harness) async throws {
        let series = try Contract.data("app/series/the-bear.json")
        let seriesMe = try Contract.data("app/series-me/partway.json")
        let season = try Contract.data("app/season/signed-out.json")
        let nextUp = try Contract.data("app/season/next-up.json")
        await h.server.answerAPI { request in
            switch request.url?.path() ?? "" {
            case "/api/app/series/136315": (200, ["ETag": #""s1""#], series)
            case "/api/app/series/136315/me": (200, [:], seriesMe)
            case "/api/app/series/136315/marks": (200, [:], seriesMe)
            case "/api/app/series/136315/seasons/1", "/api/app/series/136315/seasons/2": (200, [:], season)
            case "/api/app/series/136315/seasons/1/me", "/api/app/series/136315/seasons/3/me": (200, [:], nextUp)
            default: (404, [:], Data(#"{"error":"NotFound"}"#.utf8))
            }
        }
    }

    @Test func signedOutItLoadsTheSeriesThenItsFirstSeason() async throws {
        let h = Harness()
        try await answerContract(h)
        let page = SeriesPage(id: 136315, region: "GB", model: h.model())

        await page.load()

        #expect(page.series?.title == "The Bear")
        #expect(page.selectedSeason == 1)
        #expect(page.season?.name == "Season 2") // the fixture's season answer
        let paths = await h.server.requests.compactMap { $0.url?.path() }
        #expect(paths == ["/api/app/series/136315", "/api/app/series/136315/seasons/1"])
        // The device's region rides on the series request (rating, provider).
        let query = await h.server.requests.first?.url?.query()
        #expect(query == "region=GB")
    }

    @Test func aMembersWallCarriesTheirMarksFromTheirOwnSeason() async throws {
        let h = Harness()
        try await h.signIn()
        try await answerContract(h)
        let page = SeriesPage(id: 136315, region: "GB", model: h.model())

        await page.load()

        #expect(page.me?.watchedCount == 21)
        #expect(page.selectedSeason == 3)
        #expect(page.season?.focus?.episode.code == "S03E05")
        let requests = await h.server.requests.filter { $0.url?.path().contains("/seasons/") == true }
        #expect(requests.map { $0.url?.path() } == ["/api/app/series/136315/seasons/3/me"])
        #expect(requests.first?.value(forHTTPHeaderField: "Authorization") != nil)
    }

    @Test func applyingAMarkPostsToMarksAndUpdatesSeriesMe() async throws {
        let h = Harness()
        try await h.signIn()
        try await answerContract(h)
        let page = SeriesPage(id: 136315, region: "GB", model: h.model())
        await page.load()

        let updated = try await page.apply(.setInList(list: .favorites, value: false))

        #expect(updated.watchedCount == 21)
        let postRequest = await h.server.requests.first { $0.url?.path() == "/api/app/series/136315/marks" }
        #expect(postRequest?.httpMethod == "POST")
        #expect(postRequest?.value(forHTTPHeaderField: "Authorization") != nil)
    }

    @Test func choosingASeasonLoadsItOnce() async throws {
        let h = Harness()
        try await answerContract(h)
        let page = SeriesPage(id: 136315, region: "GB", model: h.model())
        await page.load()

        await page.select(season: 2)
        await page.select(season: 1)
        await page.select(season: 2)

        #expect(page.selectedSeason == 2)
        let seasonCalls = await h.server.requests.compactMap { $0.url?.path() }.filter { $0.contains("/seasons/") }
        #expect(seasonCalls == ["/api/app/series/136315/seasons/1", "/api/app/series/136315/seasons/2"])
    }

    @Test func aMissingSeriesSaysSo() async throws {
        let h = Harness()
        try await answerContract(h)
        let page = SeriesPage(id: 1, region: "GB", model: h.model())

        await page.load()

        #expect(page.series == nil)
        #expect(page.failure == .notFound)
    }

    @Test func aFailedReadWithNothingKeptOffersTryAgain() async throws {
        let h = Harness()
        await h.server.failAPI(with: URLError(.notConnectedToInternet))
        let page = SeriesPage(id: 136315, region: "GB", model: h.model())

        await page.load()

        #expect(page.failure == .unavailable)
    }

    // MARK: Marking

    private func answerMember(_ h: Harness, historyFails: Bool = false, holdMarks: ManualGate? = nil) async throws {
        let series = try Contract.data("app/series/the-bear.json")
        let seriesMe = try Contract.data("app/series-me/partway.json")
        let nextUp = try Contract.data("app/season/next-up.json")
        let history = try Contract.data("app/series-history/partway.json")
        await h.server.answerAPI { request in
            switch request.url?.path() ?? "" {
            case "/api/app/series/136315": (200, [:], series)
            case "/api/app/series/136315/me", "/api/app/series/136315/marks": (200, [:], seriesMe)
            case "/api/app/series/136315/history": historyFails ? (500, [:], Data(#"{"error":"Failed"}"#.utf8)) : (200, [:], history)
            default: (200, [:], nextUp)
            }
        }
        if let holdMarks {
            await h.server.onAPIPath { path in
                if path.hasSuffix("/marks") { await holdMarks.wait() }
            }
        }
    }

    @Test func aFailedHistoryReloadAfterAMarkKeepsTheHistoryShown() async throws {
        let h = Harness()
        try await h.signIn()
        try await answerMember(h)
        let page = SeriesPage(id: 136315, region: "GB", model: h.model())
        await page.load()
        _ = try await page.loadHistory()
        try await answerMember(h, historyFails: true)

        try await page.apply(.markEpisodes([.init(ref: Episode.Ref(seasonNumber: 3, episodeNumber: 5), when: .now)]))

        let shown = try #require(page.history)
        #expect(shown.seasons.first { $0.seasonNumber == 3 }?.episodes.first { $0.episodeNumber == 5 }?.mark == .watched)
    }

    @Test func aFailedHistoryReloadAfterAnotherSurfacesWriteKeepsTheHistoryShown() async throws {
        let h = Harness()
        try await h.signIn()
        try await answerMember(h)
        let model = h.model()
        let page = SeriesPage(id: 136315, region: "GB", model: model)
        await page.load()
        let loaded = try await page.loadHistory()
        try await answerMember(h, historyFails: true)
        let me = try #require(page.me)

        page.syncExternalMutation(.init(seriesID: 136315, command: .markNext, stage: .committed(me)))
        await page.externalRefresh?.value

        #expect(page.history == loaded)
    }

    @Test func aSecondPressOnAnEpisodeStillSavingWritesNothing() async throws {
        let h = Harness()
        try await h.signIn()
        let gate = ManualGate()
        try await answerMember(h, holdMarks: gate)
        let page = SeriesPage(id: 136315, region: "GB", model: h.model())
        await page.load()
        let plan = MarkPlan.toggle(.open(Episode.Ref(seasonNumber: 3, episodeNumber: 5)), title: nil, openBefore: [], neverAskBefore: false)

        let first = Task { try await page.run(plan) }
        await gate.waitUntilEntered()
        let second = try await page.run(plan)
        await gate.release()
        let firstRan = try await first.value

        #expect(firstRan)
        #expect(!second)
        let marks = await h.server.requests.filter { $0.url?.path().hasSuffix("/marks") == true }
        #expect(marks.count == 1)
    }

    @Test func aPressThatFailsAfterItsFirstWriteSaysPartOfItSaved() async throws {
        let h = Harness()
        try await h.signIn()
        try await answerMember(h)
        let page = SeriesPage(id: 136315, region: "GB", model: h.model())
        await page.load()
        let seriesMe = try Contract.data("app/series-me/partway.json")
        let count = Counter()
        await h.server.answerAPI { request in
            guard request.url?.path().hasSuffix("/marks") == true else { return (200, [:], seriesMe) }
            return count.next() == 1 ? (200, [:], seriesMe) : (500, [:], Data(#"{"error":"Failed"}"#.utf8))
        }

        let partial = await #expect(throws: MarkingFailure.self) {
            try await page.applyAll([.unmarkEpisodes([Episode.Ref(seasonNumber: 2, episodeNumber: 4)]), .prefs(.init(skip: ["S02E04"]))])
        }
        #expect(partial?.message == MarkingCopy.partialMessage)

        let none = await #expect(throws: MarkingFailure.self) {
            try await page.applyAll([.prefs(.init(unskip: ["S02E04"]))])
        }
        #expect(none?.message == MarkingCopy.errorMessage)
    }

    // MARK: Writes in order (one chain per series)

    /// partway.json with its lists, stop and wait changed.
    private func seriesMe(favourite: Bool = true, watchlist: Bool = false, stopped: Bool = false, waiting: Int? = nil) throws -> Data {
        var object = try #require(JSONSerialization.jsonObject(with: Contract.data("app/series-me/partway.json")) as? [String: Any])
        object["lists"] = ["favourite": favourite, "watchlist": watchlist]
        var remote = try #require(object["remote"] as? [String: Any])
        var stop = try #require(remote["stop"] as? [String: Any])
        stop["latched"] = stopped
        remote["stop"] = stop
        remote["wait"] = waiting.map { season -> [String: Any] in
            ["disabled": false, "finaleDate": NSNull(), "label": "Waiting to binge", "latched": true, "meta": "", "seasonNumber": season]
        } ?? NSNull()
        object["remote"] = remote
        return try JSONSerialization.data(withJSONObject: object)
    }

    /// Holds the first two marks writes on their own gates, failing the first.
    private func answerTwoWrites(_ h: Harness, first: ManualGate, second: ManualGate, secondAnswer: Data) async throws {
        let me = try seriesMe(favourite: false)
        let history = try Contract.data("app/series-history/partway.json")
        let next = try Contract.data("app/season/next-up.json")
        let seriesBody = try Contract.data("app/series/the-bear.json")
        let count = Counter()
        let seen = Counter()
        await h.server.onAPIPath { path in
            guard path.hasSuffix("/marks") else { return }
            if seen.next() == 1 { await first.wait() } else { await second.wait() }
        }
        await h.server.answerAPI { request in
            switch request.url?.path() ?? "" {
            case "/api/app/series/136315": (200, [:], seriesBody)
            case "/api/app/series/136315/me": (200, [:], me)
            case "/api/app/series/136315/history": (200, [:], history)
            case "/api/app/series/136315/marks":
                count.next() == 1 ? (500, [:], Data(#"{"error":"Failed"}"#.utf8)) : (200, [:], secondAnswer)
            default: (200, [:], next)
            }
        }
    }

    @Test func aWriteWaitsForTheSeriesEarlierOneAndAFailureTakesBackOnlyItsOwnChange() async throws {
        let h = Harness()
        try await h.signIn()
        let first = ManualGate()
        let second = ManualGate()
        try await answerTwoWrites(h, first: first, second: second, secondAnswer: seriesMe(favourite: false, watchlist: true))
        let model = h.model()
        _ = try await model.load(.seriesMe(136315, region: "GB"))
        model.recordSeriesMe(try #require(model.stored(.seriesMe(136315, region: "GB"))), for: 136315)

        let favourite = Task { try await model.applyMutation(136315, region: "GB", command: .setInList(list: .favorites, value: true)) }
        await first.waitUntilEntered()
        let watchlist = Task { try await model.applyMutation(136315, region: "GB", command: .setInList(list: .watchlist, value: true)) }
        await Task.yield()

        // Both drawn at once; only the first write has reached the server.
        #expect(model.liveSeriesMe[136315]?.lists == .init(favourite: true, watchlist: true))
        #expect(await marksRequests(h) == 1)

        await first.release()
        await #expect(throws: LoadError.self) { try await favourite.value }
        // The failed favourite is taken back; the watchlist write still pending stays drawn.
        #expect(model.liveSeriesMe[136315]?.lists == .init(favourite: false, watchlist: true))

        await second.waitUntilEntered()
        #expect(await marksRequests(h) == 2)
        await second.release()
        _ = try await watchlist.value
        #expect(model.liveSeriesMe[136315]?.lists == .init(favourite: false, watchlist: true))
    }

    @Test func aPageTakesBackOnlyTheFailedWriteWhileALaterOneIsPending() async throws {
        let h = Harness()
        try await h.signIn()
        let first = ManualGate()
        let second = ManualGate()
        try await answerTwoWrites(h, first: first, second: second, secondAnswer: seriesMe(favourite: false, watchlist: true))
        let page = SeriesPage(id: 136315, region: "GB", model: h.model())
        await page.load()

        let favourite = Task { try await page.apply(.setInList(list: .favorites, value: true)) }
        await first.waitUntilEntered()
        let watchlist = Task { try await page.apply(.setInList(list: .watchlist, value: true)) }
        await Task.yield()
        #expect(page.me?.lists == .init(favourite: true, watchlist: true))

        await first.release()
        await #expect(throws: LoadError.self) { try await favourite.value }
        #expect(page.me?.lists == .init(favourite: false, watchlist: true))

        await second.release()
        _ = try await watchlist.value
        #expect(page.me?.lists == .init(favourite: false, watchlist: true))
    }

    @Test func aPagesOwnWriteEchoedAfterItSettledNeverReloadsThePageAgain() async throws {
        let h = Harness()
        try await h.signIn()
        try await answerMember(h)
        let model = h.model()
        let page = SeriesPage(id: 136315, region: "GB", model: model)
        await page.load()

        try await page.apply(.setInList(list: .favorites, value: false))
        let revision = page.revision
        let requests = await h.server.requests.count
        // The screen hands the model's events to the page on its next update: after the write settled.
        let echo = try #require(model.lastMutation)
        page.syncExternalMutation(echo)
        await page.externalRefresh?.value

        #expect(page.revision == revision)
        #expect(await h.server.requests.count == requests)
    }

    private func marksRequests(_ h: Harness) async -> Int {
        await h.server.requests.filter { $0.url?.path().hasSuffix("/marks") == true }.count
    }

    // MARK: A history read in flight never undoes a write

    @Test func aHistoryReadThatStartedBeforeAWriteNeverReplacesWhatTheWriteDrew() async throws {
        let h = Harness()
        try await h.signIn()
        let stale = try Contract.data("app/series-history/partway.json")
        var object = try #require(JSONSerialization.jsonObject(with: stale) as? [String: Any])
        var seasons = try #require(object["seasons"] as? [[String: Any]])
        var episodes = try #require(seasons[2]["episodes"] as? [[String: Any]])
        episodes[4]["mark"] = "watched"
        episodes[4]["watchedAt"] = 1_780_000_000_000
        seasons[2]["episodes"] = episodes
        object["seasons"] = seasons
        let marked = try JSONSerialization.data(withJSONObject: object)
        let me = try Contract.data("app/series-me/partway.json")
        let next = try Contract.data("app/season/next-up.json")
        let seriesBody = try Contract.data("app/series/the-bear.json")
        let held = ManualGate()
        let reads = Counter()
        let answers = Counter()
        await h.server.onAPIPath { path in
            // The second history read (the one in flight) waits for the test.
            if path.hasSuffix("/history"), reads.next() == 2 { await held.wait() }
        }
        await h.server.answerAPI { request in
            switch request.url?.path() ?? "" {
            case "/api/app/series/136315": (200, [:], seriesBody)
            case "/api/app/series/136315/me", "/api/app/series/136315/marks": (200, [:], me)
            // Answered in this order: the page's first read, the reload after the
            // write (the server has the mark), then the held read's old answer.
            case "/api/app/series/136315/history": (200, [:], answers.next() == 2 ? marked : stale)
            default: (200, [:], next)
            }
        }
        let page = SeriesPage(id: 136315, region: "GB", model: h.model())
        await page.load()
        let s3e5 = Episode.Ref(seasonNumber: 3, episodeNumber: 5)
        // A member's page reads the history with it, so a whole-series press can plan at once.
        #expect(page.historyIsFresh)
        #expect(page.history?.mark(of: s3e5) == .next)

        let inFlight = Task { try await page.loadHistory() }
        await held.waitUntilEntered()
        try await page.apply(.markEpisodes([.init(ref: s3e5, when: .now)]))
        #expect(page.history?.mark(of: s3e5) == .watched)

        await held.release()
        _ = try await inFlight.value
        #expect(page.history?.mark(of: s3e5) == .watched)
    }

    // MARK: Undo puts back the stop or wait a press ended (S1)

    @Test func undoOfAMarkThatEndedAStopStopsTheSeriesAgainOnceTheRecordsAreBack() async throws {
        let h = Harness()
        try await h.signIn()
        let stoppedMe = try seriesMe(stopped: true)
        let watchingMe = try seriesMe(stopped: false)
        let next = try Contract.data("app/season/next-up.json")
        let seriesBody = try Contract.data("app/series/the-bear.json")
        let history = try Contract.data("app/series-history/partway.json")
        await h.server.answerAPI { request in
            switch request.url?.path() ?? "" {
            case "/api/app/series/136315": (200, [:], seriesBody)
            case "/api/app/series/136315/me": (200, [:], stoppedMe)
            case "/api/app/series/136315/marks": (200, [:], watchingMe)
            case "/api/app/series/136315/history": (200, [:], history)
            default: (200, [:], next)
            }
        }
        let page = SeriesPage(id: 136315, region: "GB", model: h.model())
        await page.load()
        let s3e5 = Episode.Ref(seasonNumber: 3, episodeNumber: 5)
        let plan = MarkPlan.toggle(.open(s3e5), title: nil, openBefore: [], neverAskBefore: true)

        let outcome = await page.perform(plan)

        #expect(outcome == .saved(undo: [.unmarkEpisodes([s3e5]), .prefs(.init(paused: .some("stop")))]))
    }

    @Test func undoOfAMarkThatEndedAWaitWaitsForTheSeasonAgain() async throws {
        let h = Harness()
        try await h.signIn()
        let waitingMe = try seriesMe(waiting: 3)
        let watchingMe = try seriesMe()
        let next = try Contract.data("app/season/next-up.json")
        let seriesBody = try Contract.data("app/series/the-bear.json")
        await h.server.answerAPI { request in
            switch request.url?.path() ?? "" {
            case "/api/app/series/136315": (200, [:], seriesBody)
            case "/api/app/series/136315/me": (200, [:], waitingMe)
            case "/api/app/series/136315/marks": (200, [:], watchingMe)
            default: (200, [:], next)
            }
        }
        let writer = SeriesWriter(model: h.model(), id: 136315, region: "GB")
        _ = try await h.model().load(.seriesMe(136315, region: "GB"))
        let s3e5 = Episode.Ref(seasonNumber: 3, episodeNumber: 5)

        let outcome = await writer.perform(.toggle(.open(s3e5), title: nil, openBefore: [], neverAskBefore: true))

        #expect(outcome == .saved(undo: [.unmarkEpisodes([s3e5]), .prefs(.init(waitSeason: .some(3)))]))
    }

    // MARK: A partial save keeps its Undo (S7)

    @Test func aPressThatSavedPartOfItsWritesStillOffersItsUndo() async throws {
        let h = Harness()
        try await h.signIn()
        try await answerMember(h)
        let page = SeriesPage(id: 136315, region: "GB", model: h.model())
        await page.load()
        let me = try Contract.data("app/series-me/partway.json")
        let count = Counter()
        await h.server.answerAPI { request in
            guard request.url?.path().hasSuffix("/marks") == true else { return (200, [:], me) }
            return count.next() == 1 ? (200, [:], me) : (500, [:], Data(#"{"error":"Failed"}"#.utf8))
        }
        let watched = EpisodeState(ref: Episode.Ref(seasonNumber: 2, episodeNumber: 4), mark: .watched, record: .init(watchedAt: 1_700_000_000_000))
        let skip = MarkPlan.toggleSkip(watched, title: nil)

        guard case let .failed(failure, undo) = await page.perform(skip) else {
            Issue.record("Expected a partly saved press")
            return
        }
        #expect(failure.savedSome)
        #expect(undo == skip.undo)

        let none = await page.perform(.toggleSkip(.open(Episode.Ref(seasonNumber: 3, episodeNumber: 6)), title: nil))
        guard case let .failed(nothingSaved, nothingToUndo) = none else {
            Issue.record("Expected a failed press")
            return
        }
        #expect(!nothingSaved.savedSome)
        #expect(nothingToUndo.isEmpty)
    }
}

extension SeriesHistory {
    fileprivate func mark(of ref: Episode.Ref) -> EpisodeMark? {
        seasons.first { $0.seasonNumber == ref.seasonNumber }?.episodes.first { $0.episodeNumber == ref.episodeNumber }?.mark
    }
}

/// Counts calls across the server's sendable closure.
private final class Counter: Sendable {
    private let value = Mutex(0)

    func next() -> Int {
        value.withLock { count in
            count += 1
            return count
        }
    }
}
