@testable import Core
import Foundation
import Synchronization
import Testing

/// How a series page reaches its wall: everything it can ask at once goes at
/// once, a press on its tile starts the series' read before the push, and
/// the first frame paints only what memory holds.
@MainActor
struct SeriesPageLoadTests {
    private static let bear = 136_315
    private static let seriesPath = "/api/app/series/136315"

    private func answer(_ h: Harness) async throws {
        let series = try Contract.data("app/series/the-bear.json")
        let seriesMe = try Contract.data("app/series-me/partway.json")
        let season = try Contract.data("app/season/signed-out.json")
        let nextUp = try Contract.data("app/season/next-up.json")
        let history = try Contract.data("app/series-history/partway.json")
        await h.server.answerAPI { request in
            switch request.url?.path() ?? "" {
            case Self.seriesPath: (200, ["ETag": #""s1""#], series)
            case "/api/app/series/136315/me": (200, [:], seriesMe)
            case "/api/app/series/136315/history": (200, [:], history)
            case "/api/app/series/136315/seasons/2": (200, [:], season)
            case "/api/app/series/136315/seasons/3/me": (200, [:], nextUp)
            default: (404, [:], Data(#"{"error":"NotFound"}"#.utf8))
            }
        }
    }

    /// Holds the answers to `paths` until `release()`.
    private func hold(_ paths: Set<String>, on h: Harness) async -> ManualGate {
        let gate = ManualGate()
        await h.server.onAPIPath { path in
            if paths.contains(path) { await gate.wait() }
        }
        return gate
    }

    private func paths(_ h: Harness) async -> [String] {
        await h.server.requests.compactMap { $0.url?.path() }
    }

    /// Waits until the server was asked for every one of `wanted`.
    private func asked(_ wanted: Set<String>, of h: Harness) async -> Bool {
        for _ in 0..<200 {
            if wanted.isSubset(of: Set(await paths(h))) { return true }
            try? await Task.sleep(for: .milliseconds(10))
        }
        return false
    }

    // MARK: Called off

    /// A page whose load is called off part way (popped, or its view
    /// rebuilt) shows no failure, and its marks stay on.
    @Test func aLoadCalledOffIsNeitherUnavailableNorMarksOff() async throws {
        let h = Harness()
        try await h.signIn()
        try await answer(h)
        let gate = await hold([Self.seriesPath, "/api/app/series/136315/me"], on: h)
        let page = SeriesPage(id: Self.bear, region: "GB", model: h.model())

        let load = Task { await page.load() }
        #expect(await asked([Self.seriesPath], of: h))
        load.cancel()
        await load.value
        await gate.release()

        #expect(page.failure == nil, "a called-off load reads as unavailable")
        #expect(!page.meFailed, "a called-off read switches the marks off")
        #expect(page.canWrite)
    }

    // MARK: At once

    @Test func aMemberWithUpNextKeptAsksTheSeasonAndHistoryWhileTheSeriesIsOnItsWay() async throws {
        let h = Harness()
        try await h.signIn()
        try await answer(h)
        let kept = try Contract.data("app/series-me/partway.json")
        h.snapshots.write(Snapshot(body: kept, etag: nil), for: Screen<SeriesMe>.seriesMe(Self.bear, region: "GB").key)
        let gate = await hold([Self.seriesPath, "/api/app/series/136315/me"], on: h)
        let page = SeriesPage(id: Self.bear, region: "GB", model: h.model())

        let load = Task { await page.load() }

        #expect(await asked(["/api/app/series/136315/seasons/3/me", "/api/app/series/136315/history"], of: h))
        await gate.release()
        await load.value
        #expect(page.season?.focus?.episode.code == "S03E05")
        #expect(page.history != nil)
        #expect(await paths(h).filter { $0.contains("/seasons/") } == ["/api/app/series/136315/seasons/3/me"])
    }

    @Test func theOpeningTilesSeasonIsAskedWhileTheSeriesIsOnItsWay() async throws {
        let h = Harness()
        try await answer(h)
        let gate = await hold([Self.seriesPath], on: h)
        let page = SeriesPage(id: Self.bear, region: "GB", model: h.model(), season: 2)

        let load = Task { await page.load() }

        #expect(await asked(["/api/app/series/136315/seasons/2"], of: h))
        await gate.release()
        await load.value
        #expect(page.selectedSeason == 2)
        #expect(page.season != nil)
    }

    // MARK: The press

    @Test func aPressThenThePageAsksForTheSeriesOnce() async throws {
        let h = Harness()
        try await answer(h)
        let gate = await hold([Self.seriesPath], on: h)
        let model = h.model()

        let press = Task { await SeriesPage.prefetch(Self.bear, region: "GB", model: model) }
        await gate.waitUntilEntered()
        let page = SeriesPage(id: Self.bear, region: "GB", model: model)
        let load = Task { await page.load() }
        // The press lifts once the page has joined its read, which stands.
        let screen = Screen<Series>.series(Self.bear, region: "GB")
        for _ in 0..<500 where h.services.screens.waiterCount(screen) < 2 {
            try await Task.sleep(for: .milliseconds(10))
        }
        #expect(h.services.screens.waiterCount(screen) == 2)
        press.cancel()
        await gate.release()
        await load.value

        #expect(page.series?.title == "The Bear")
        #expect(await paths(h).filter { $0 == Self.seriesPath }.count == 1)
    }

    @Test func aPressThatFinishedBeforeThePushIsNotAskedAgain() async throws {
        let h = Harness()
        try await answer(h)
        let model = h.model()

        await SeriesPage.prefetch(Self.bear, region: "GB", model: model)
        let page = SeriesPage(id: Self.bear, region: "GB", model: model)

        #expect(page.series?.title == "The Bear", "painted on the first frame")
        await page.load()
        #expect(await paths(h).filter { $0 == Self.seriesPath }.count == 1)
    }

    @Test func anAbandonedPressKeepsNothingOfItsRead() async throws {
        let h = Harness()
        try await answer(h)
        let gate = await hold([Self.seriesPath], on: h)
        let model = h.model()

        let press = Task { await SeriesPage.prefetch(Self.bear, region: "GB", model: model) }
        await gate.waitUntilEntered()
        press.cancel()
        await press.value
        await gate.release()

        #expect(model.cached(.series(Self.bear, region: "GB")) == nil)
        await page(model).load()
        #expect(await paths(h).filter { $0 == Self.seriesPath }.count == 2)
    }

    private func page(_ model: AppModel) -> SeriesPage {
        SeriesPage(id: Self.bear, region: "GB", model: model)
    }

    // MARK: The first frame

    @Test func theFirstFrameReadsNoDiskAndAPressRestoresIt() async throws {
        let h = Harness()
        try await answer(h)
        let kept = try Contract.data("app/series/the-bear.json")
        h.snapshots.write(Snapshot(body: kept, etag: #""s1""#), for: Screen<Series>.series(Self.bear, region: "GB").key)
        await h.server.failAPI(with: URLError(.notConnectedToInternet))
        let model = h.model()

        #expect(page(model).series == nil, "the disk is never read on the main thread")
        await SeriesPage.prefetch(Self.bear, region: "GB", model: model)
        #expect(page(model).series?.title == "The Bear")
    }

    @Test func aPageOpenedWithoutAPressPaintsTheDisksCopyBeforeTheServerAnswers() async throws {
        let h = Harness()
        try await answer(h)
        let kept = try Contract.data("app/series/the-bear.json")
        h.snapshots.write(Snapshot(body: kept, etag: #""s1""#), for: Screen<Series>.series(Self.bear, region: "GB").key)
        let gate = await hold([Self.seriesPath], on: h)
        let page = page(h.model())

        let load = Task { await page.load() }
        await gate.waitUntilEntered()
        for _ in 0..<200 where page.series == nil {
            try await Task.sleep(for: .milliseconds(5))
        }

        #expect(page.series?.title == "The Bear")
        await gate.release()
        await load.value
    }
}
