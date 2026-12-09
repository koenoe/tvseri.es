@testable import Core
import Foundation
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
}

/// Counts calls across the server's sendable closure.
private final class Counter: @unchecked Sendable {
    private let lock = NSLock()
    private var value = 0

    func next() -> Int {
        lock.withLock {
            value += 1
            return value
        }
    }
}
