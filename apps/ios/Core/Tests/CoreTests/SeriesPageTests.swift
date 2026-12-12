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
        let marked = try Contract.data("app/series-marks/mark-episodes.json")
        await h.server.answerAPI { request in
            switch request.url?.path() ?? "" {
            case "/api/app/series/136315": (200, ["ETag": #""s1""#], series)
            case "/api/app/series/136315/me": (200, [:], seriesMe)
            case "/api/app/series/136315/marks": (200, [:], marked)
            case "/api/app/series/136315/seasons/1", "/api/app/series/136315/seasons/2": (200, [:], season)
            case "/api/app/series/136315/seasons/1/me", "/api/app/series/136315/seasons/3/me": (200, [:], nextUp)
            default: (404, [:], Data(#"{"error":"NotFound"}"#.utf8))
            }
        }
    }

    /// An outage's degraded answer (`series/sections-outage`) never replaces
    /// the good copy kept on the device: the page keeps the kept cast, the
    /// next visit paints it again, and Try again asks the server anew.
    @Test func aDegradedAnswerNeverReplacesTheKeptCopy() async throws {
        let h = Harness()
        try await answerContract(h)
        let good = SeriesPage(id: 136315, region: "GB", model: h.model())
        await good.load()
        let keptCast = try #require(good.series?.cast)

        var outage = try JSONSerialization.jsonObject(with: Contract.data("app/series/sections-outage.json")) as! [String: Any]
        outage["id"] = 136315
        let degraded = try JSONSerialization.data(withJSONObject: outage)
        await h.server.answerAPI { request in
            request.url?.path() == "/api/app/series/136315" ? (200, [:], degraded) : (404, [:], Data(#"{"error":"NotFound"}"#.utf8))
        }
        h.clock.advance(by: ScreenLoader.publicFreshness + 1)
        let model = h.model()
        let page = SeriesPage(id: 136315, region: "GB", model: model)
        await page.load()
        #expect(page.series?.title == "Partial Outage")
        #expect(page.series?.cast == keptCast && page.series?.castFailed == false)

        let next = SeriesPage(id: 136315, region: "GB", model: h.model())
        await next.load()
        #expect(next.series?.cast == keptCast)

        // Within the freshness window a degraded answer isn't reused: Try
        // again reaches the server.
        let before = await h.server.apiCalls.count
        await page.load()
        #expect(await h.server.apiCalls.count > before)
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

    @Test func aPressPostsToMarksAndTakesTheAnswerAsTheSeries() async throws {
        let h = Harness()
        try await h.signIn()
        try await answerContract(h)
        let page = SeriesPage(id: 136315, region: "GB", model: h.model())
        await page.load()

        let result = await page.press(.toggle(.open(Episode.Ref(seasonNumber: 3, episodeNumber: 5))))

        #expect(result.outcome == .saved)
        #expect(result.toast == "Marked S03E05 Children · Just now")
        #expect(page.me?.watchedCount == 22)
        #expect(page.season?.focus?.episode.code == "S03E06")
        let post = try #require(await h.server.requests.first { $0.url?.path() == "/api/app/series/136315/marks" })
        #expect(post.httpMethod == "POST")
        let query = URLComponents(url: try #require(post.url), resolvingAgainstBaseURL: false)?.queryItems ?? []
        #expect(query.contains(URLQueryItem(name: "region", value: "GB")))
        #expect(query.contains(URLQueryItem(name: "tz", value: TimeZone.current.identifier)))
        // The answer carried the series and its season: nothing is read again.
        let after = await h.server.requests.drop { $0 != post }.dropFirst()
        #expect(after.isEmpty)
    }

    @Test func aSavedWriteTheServerCouldntReadBackIsKeptAndReadAgain() async throws {
        let h = Harness()
        try await h.signIn()
        try await answerContract(h)
        let page = SeriesPage(id: 136315, region: "GB", model: h.model())
        await page.load()
        let seriesMe = try Contract.data("app/series-me/partway.json")
        let nextUp = try Contract.data("app/season/next-up.json")
        await h.server.answerAPI { request in
            switch request.url?.path() ?? "" {
            case "/api/app/series/136315/marks": (502, [:], Data(#"{"error":"Saved"}"#.utf8))
            case "/api/app/series/136315/me": (200, [:], seriesMe)
            default: (200, [:], nextUp)
            }
        }

        let meReads = await h.server.requests.filter { $0.url?.path() == "/api/app/series/136315/me" }.count
        // The read it owes runs on its own: held, so what the press drew is what's checked.
        let reread = ManualGate()
        await h.server.onAPIPath { path in
            if path == "/api/app/series/136315/me" { await reread.wait() }
        }

        let result = await page.press(.toggle(.open(Episode.Ref(seasonNumber: 3, episodeNumber: 5))))

        #expect(result.outcome == .savedUnread)
        #expect(result.failureMessage == nil)
        #expect(page.me?.watchedCount == 22, "kept as drawn, never taken back")
        await reread.release()
        for _ in 0..<50 {
            if await h.server.requests.filter({ $0.url?.path() == "/api/app/series/136315/me" }).count > meReads { break }
            try await Task.sleep(for: .milliseconds(10))
        }
        #expect(await h.server.requests.filter { $0.url?.path() == "/api/app/series/136315/me" }.count == meReads + 1)
    }

    @Test func aRefusedWriteIsTakenBackWithTheErrorWords() async throws {
        let h = Harness()
        try await h.signIn()
        try await answerContract(h)
        let page = SeriesPage(id: 136315, region: "GB", model: h.model())
        await page.load()
        await h.server.answerAPI { _ in (502, [:], Data(#"{"error":"Failed"}"#.utf8)) }

        let result = await page.press(.toggle(.open(Episode.Ref(seasonNumber: 3, episodeNumber: 5))))

        #expect(result.outcome == .failed(savedSome: false))
        #expect(result.failureMessage == MarkingCopy.errorMessage)
        #expect(page.me?.watchedCount == 21)
    }

    /// The web's `promptSignIn` (`commands/core.ts`): a write that meets an
    /// ended session asks to sign in, never "Couldn't save".
    @Test func aWriteThatMeetsAnEndedSessionAsksToSignIn() async throws {
        let h = Harness()
        try await h.signIn()
        try await answerContract(h)
        let model = h.model()
        let page = SeriesPage(id: 136315, region: "GB", model: model)
        await page.load()
        await h.server.answerAPI { _ in (401, [:], Data(#"{"error":"AccountGone"}"#.utf8)) }

        let result = await page.press(.toggle(.open(Episode.Ref(seasonNumber: 3, episodeNumber: 5))))

        #expect(result.outcome == .signedOut)
        #expect(result.failureMessage == nil)
        #expect(model.phase == .signedOut)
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

    private func answerMember(_ h: Harness, holdMarks: ManualGate? = nil) async throws {
        let series = try Contract.data("app/series/the-bear.json")
        let seriesMe = try Contract.data("app/series-me/partway.json")
        let nextUp = try Contract.data("app/season/next-up.json")
        let history = try Contract.data("app/series-history/partway.json")
        let marked = try Contract.data("app/series-marks/mark-episodes.json")
        await h.server.answerAPI { request in
            switch request.url?.path() ?? "" {
            case "/api/app/series/136315": (200, [:], series)
            case "/api/app/series/136315/me": (200, [:], seriesMe)
            case "/api/app/series/136315/marks": (200, [:], marked)
            case "/api/app/series/136315/history": (200, [:], history)
            default: (200, [:], nextUp)
            }
        }
        if let holdMarks {
            await h.server.onAPIPath { path in
                if path.hasSuffix("/marks") { await holdMarks.wait() }
            }
        }
    }

    @Test func aMarkIsDrawnOnTheHistoryWithoutReadingItAgain() async throws {
        let h = Harness()
        try await h.signIn()
        try await answerMember(h)
        let page = SeriesPage(id: 136315, region: "GB", model: h.model())
        await page.load()
        let s3e5 = Episode.Ref(seasonNumber: 3, episodeNumber: 5)
        #expect(page.history?.mark(of: s3e5) == .next)
        let before = await h.server.requests.filter { $0.url?.path().hasSuffix("/history") == true }.count

        await page.press(.toggle(.open(s3e5)))

        #expect(page.history?.mark(of: s3e5) == .watched)
        #expect(await h.server.requests.filter { $0.url?.path().hasSuffix("/history") == true }.count == before)
    }

    @Test func aSecondPressOnAnEpisodeStillSavingWritesNothing() async throws {
        let h = Harness()
        try await h.signIn()
        let gate = ManualGate()
        try await answerMember(h, holdMarks: gate)
        let page = SeriesPage(id: 136315, region: "GB", model: h.model())
        await page.load()
        let plan = MarkPlan.toggle(.open(Episode.Ref(seasonNumber: 3, episodeNumber: 5)))

        let first = Task { await page.press(plan) }
        await gate.waitUntilEntered()
        let second = await page.press(plan)
        await gate.release()

        #expect(await first.value.outcome == .saved)
        #expect(second.outcome == .refused)
        let marks = await h.server.requests.filter { $0.url?.path().hasSuffix("/marks") == true }
        #expect(marks.count == 1)
    }

    // MARK: A history read in flight never undoes a write

    @Test func aHistoryReadThatStartedBeforeAWriteNeverReplacesWhatTheWriteDrew() async throws {
        let h = Harness()
        try await h.signIn()
        let stale = try Contract.data("app/series-history/partway.json")
        let me = try Contract.data("app/series-me/partway.json")
        let next = try Contract.data("app/season/next-up.json")
        let seriesBody = try Contract.data("app/series/the-bear.json")
        let marked = try Contract.data("app/series-marks/mark-episodes.json")
        let held = ManualGate()
        let reads = Counter()
        await h.server.onAPIPath { path in
            // The second history read (the one in flight) waits for the test.
            if path.hasSuffix("/history"), reads.next() == 2 { await held.wait() }
        }
        await h.server.answerAPI { request in
            switch request.url?.path() ?? "" {
            case "/api/app/series/136315": (200, [:], seriesBody)
            case "/api/app/series/136315/me": (200, [:], me)
            case "/api/app/series/136315/marks": (200, [:], marked)
            case "/api/app/series/136315/history": (200, [:], stale)
            default: (200, [:], next)
            }
        }
        let page = SeriesPage(id: 136315, region: "GB", model: h.model())
        await page.load()
        let s3e5 = Episode.Ref(seasonNumber: 3, episodeNumber: 5)
        // A member's page reads the history with it, so a whole-series press can plan at once.
        #expect(page.historyIsFresh)
        #expect(page.history?.mark(of: s3e5) == .next)

        let inFlight = Task { try await page.loadHistory(force: true) }
        await held.waitUntilEntered()
        await page.press(.toggle(.open(s3e5)))
        #expect(page.history?.mark(of: s3e5) == .watched)

        await held.release()
        _ = try await inFlight.value
        #expect(page.history?.mark(of: s3e5) == .watched)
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
