@testable import Core
import Foundation
import Testing

/// Every screen draws one series from the store: a mark made on Home shows
/// the same on the series page, Home's lane and a Profile lane, at once and
/// once answered, with no screen read again.
@MainActor
struct SeriesStoreScreensTests {
    private let bear = 136315
    private let e5 = Episode.Ref(seasonNumber: 3, episodeNumber: 5)

    @Test func aMarkOnHomeShowsTheSameOnTheSeriesPageHomeAndAProfileLane() async throws {
        let h = Harness()
        try await h.signIn()
        let series = try Contract.data("app/series/the-bear.json")
        let me = try Contract.data("app/series-me/partway.json")
        let season = try Contract.data("app/season/next-up.json")
        let history = try Contract.data("app/series-history/partway.json")
        let marked = try Contract.data("app/series-marks/mark-episodes.json")
        let home = try JSONSerialization.data(withJSONObject: {
            var object = try JSONSerialization.jsonObject(with: Contract.data("app/home-me/member.json")) as? [String: Any] ?? [:]
            var lane = object["continueWatching"] as? [String: Any] ?? [:]
            var items = lane["items"] as? [[String: Any]] ?? []
            items[0]["seriesId"] = bear
            items[0]["season"] = 3
            items[0]["episode"] = 5
            items[0]["code"] = "S03E05"
            items[0]["totalCount"] = 10
            items[0]["toWatch"] = 6
            lane["items"] = items
            object["continueWatching"] = lane
            return object
        }())
        let gate = ManualGate()
        await h.server.onAPIPath { path in
            if path.hasSuffix("/marks") { await gate.wait() }
        }
        await h.server.answerAPI { request in
            switch request.url?.path() ?? "" {
            case "/api/app/home/me": (200, [:], home)
            case "/api/app/series/136315": (200, [:], series)
            case "/api/app/series/136315/me": (200, [:], me)
            case "/api/app/series/136315/history": (200, [:], history)
            case "/api/app/series/136315/marks": (200, [:], marked)
            default: (200, [:], season)
            }
        }
        let model = h.model()
        await model.homeViewer.load(model: model, region: "GB")
        let page = SeriesPage(id: bear, region: "GB", model: model)
        await page.load()
        let reads = await h.server.requests.count

        // Home's Remote: the next episode.
        let press = Task { await model.seriesStore.press(bear, .toggle(.open(e5))) }
        await gate.waitUntilEntered()

        #expect(page.me?.watchedCount == 22)
        #expect(page.season?.episode(numbered: 5)?.mark.isWatched == true)
        #expect(model.homeViewer.homeMe?.continueWatching?.items.first { $0.seriesId == bear }?.code == "S03E06")
        #expect(model.seriesStore.isWatched(e5, of: bear))

        await gate.release()
        #expect(await press.value.outcome == .saved)

        #expect(page.me?.watchedCount == 22)
        #expect(page.season?.focus?.episode.code == "S03E06")
        #expect(model.homeViewer.homeMe?.continueWatching?.items.first { $0.seriesId == bear }?.code == "S03E06")
        #expect(model.seriesStore.isWatched(e5, of: bear))
        // Only the write: no screen read again.
        let after = await h.server.requests.dropFirst(reads).compactMap { $0.url?.path() }
        #expect(after == ["/api/app/series/136315/marks"])
    }
}
