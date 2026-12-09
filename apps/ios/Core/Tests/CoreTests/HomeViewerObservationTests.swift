@testable import Core
import Foundation
import Observation
import Synchronization
import Testing

/// What a mark, a series answer or a return to Home tells Home's readers.
/// Observation tells a property's readers of every write to it, an equal
/// one too, and the whole page reads these: a write that changes nothing
/// must not happen.
@MainActor
struct HomeViewerObservationTests {
    private static let bear = 136_315

    /// The names of the properties whose readers were told of a change.
    private final class Fired: Sendable {
        private let names = Mutex<Set<String>>([])
        func add(_ name: String) { names.withLock { _ = $0.insert(name) } }
        var value: Set<String> { names.withLock { $0 } }
    }

    /// Home's own properties, each tracked on its own, while `work` runs.
    private func invalidated(_ viewer: HomeViewer, during work: () async throws -> Void) async rethrows -> Set<String> {
        let fired = Fired()
        let reads: [(String, () -> Void)] = [
            ("answer", { _ = viewer.answer }),
            ("loadedOnce", { _ = viewer.loadedOnce }),
            ("personalFailed", { _ = viewer.personalFailed }),
            ("slotHint", { _ = viewer.slotHint }),
            ("spotlightLines", { _ = viewer.spotlightLines }),
            ("promptAnsweredIds", { _ = viewer.promptAnsweredIds }),
            ("baseWatchlist", { _ = viewer.baseWatchlist }),
            ("baseWatched", { _ = viewer.baseWatched }),
            ("baseInProgress", { _ = viewer.baseInProgress }),
            ("baseStarted", { _ = viewer.baseStarted }),
            ("baseHidden", { _ = viewer.baseHidden }),
        ]
        for (name, read) in reads {
            withObservationTracking(read) { fired.add(name) }
        }
        try await work()
        return fired.value
    }

    private func seriesMe(started: Bool = true) throws -> SeriesMe {
        var me = try JSONDecoder().decode(SeriesMe.self, from: Contract.data("app/series-me/partway.json"))
        me.started = started
        return me
    }

    /// A member's model with The Bear's page loaded and Home answered.
    private func memberOnTheBear(_ h: Harness) async throws -> (AppModel, SeriesPage) {
        try await h.signIn()
        let series = try Contract.data("app/series/the-bear.json")
        let seriesMe = try Contract.data("app/series-me/partway.json")
        let nextUp = try Contract.data("app/season/next-up.json")
        let marked = try Contract.data("app/series-marks/mark-episodes.json")
        let home = try Contract.data("app/home-me/member.json")
        await h.server.answerAPI { request in
            switch request.url?.path() ?? "" {
            case "/api/app/series/136315": (200, [:], series)
            case "/api/app/series/136315/me": (200, [:], seriesMe)
            case "/api/app/series/136315/seasons/3/me": (200, [:], nextUp)
            case "/api/app/series/136315/marks": (200, [:], marked)
            case "/api/app/home/me": (200, [:], home)
            default: (404, [:], Data(#"{"error":"NotFound"}"#.utf8))
            }
        }
        let model = h.model()
        // A reload a mark's answer schedules stays out of the measured window.
        model.homeViewer.writeReloadDelay = .seconds(60)
        await model.homeViewer.load(model: model, region: "GB")
        let page = SeriesPage(id: Self.bear, region: "GB", model: model)
        await page.load()
        return (model, page)
    }

    @Test func aMarkOnAStartedSeriesTellsHomeNothing() async throws {
        let h = Harness()
        let (model, page) = try await memberOnTheBear(h)
        let before = page.me?.watchedCount

        let fired = await invalidated(model.homeViewer) {
            await page.press(.toggle(.open(Episode.Ref(seasonNumber: 3, episodeNumber: 5))))
        }

        // The mark reached the store and Home's hint (`onMe`)…
        #expect(page.me?.watchedCount != before)
        // …and none of Home's own properties changed.
        #expect(fired.isEmpty, "told: \(fired.sorted())")
    }

    @Test func anEqualHomeAnswerTellsHomeNothing() async throws {
        let h = Harness()
        let (model, _) = try await memberOnTheBear(h)
        let answer = try #require(model.homeViewer.answer)

        let fired = await invalidated(model.homeViewer) {
            model.homeViewer.apply(answer, since: model.seriesStore.now)
        }

        #expect(fired.isEmpty, "told: \(fired.sorted())")
    }

    @Test func theSameSeriesAnswerAgainTellsHomeNothing() async throws {
        let viewer = HomeViewer(defaults: UserDefaults(suiteName: "HomeViewerObservationTests.\(UUID())")!)
        let me = try seriesMe()
        viewer.recordSeriesMe(me, for: Self.bear)

        let again = await invalidated(viewer) { viewer.recordSeriesMe(me, for: Self.bear) }
        let answered = await invalidated(viewer) { viewer.markPromptAnswered(Self.bear) }

        #expect(again.isEmpty, "told: \(again.sorted())")
        #expect(answered.isEmpty, "told: \(answered.sorted())")
    }

    /// The control: a series Home hasn't seen started tells exactly the
    /// sets it joins, so the tracking above isn't blind.
    @Test func aNewlyStartedSeriesTellsOnlyItsOwnSets() async throws {
        let viewer = HomeViewer(defaults: UserDefaults(suiteName: "HomeViewerObservationTests.\(UUID())")!)
        let me = try seriesMe()

        let fired = await invalidated(viewer) { viewer.recordSeriesMe(me, for: Self.bear) }

        #expect(fired == ["promptAnsweredIds", "baseStarted", "slotHint"])
    }

    @Test func finishingASeriesTellsTheWatchedReaders() async throws {
        let h = Harness()
        let (model, page) = try await memberOnTheBear(h)
        let fired = Fired()
        withObservationTracking { _ = model.homeViewer.watchedIds } onChange: { fired.add("watchedIds") }

        let press = Task { await page.press(MarkPlan(commands: [.markScope(seasonNumber: nil, when: .now)])) }
        _ = await press.value

        #expect(fired.value == ["watchedIds"])
    }

    // MARK: Freshness

    private func homeMeReads(_ h: Harness) async -> Int {
        await h.server.requests.filter { $0.url?.path() == "/api/app/home/me" }.count
    }

    @Test func aReturnToHomeWithinTheFreshnessWindowAsksNothing() async throws {
        let h = Harness()
        let (model, _) = try await memberOnTheBear(h)
        var clock = ContinuousClock.now
        model.homeViewer.now = { clock }
        model.homeViewer.reset()
        await model.homeViewer.load(model: model, region: "GB")
        let first = await homeMeReads(h)

        clock += .seconds(60)
        let fired = await invalidated(model.homeViewer) {
            await model.homeViewer.load(model: model, region: "GB")
        }
        #expect(await homeMeReads(h) == first)
        #expect(fired.isEmpty, "told: \(fired.sorted())")

        clock += HomeViewer.freshness
        await model.homeViewer.load(model: model, region: "GB")
        #expect(await homeMeReads(h) == first + 1)
    }

    @Test func aWriteThatNeedsTheLanesReadsThemWithinTheWindow() async throws {
        let h = Harness()
        let (model, _) = try await memberOnTheBear(h)
        model.homeViewer.writeReloadDelay = .zero
        let before = await homeMeReads(h)

        model.homeViewer.scheduleReloadAfterWrite(model: model)
        await model.homeViewer.writeReloadFinished()

        #expect(await homeMeReads(h) == before + 1)
    }

    @Test func anotherRegionIsNeverFreshFromThisOne() async throws {
        let h = Harness()
        let (model, _) = try await memberOnTheBear(h)
        let before = await homeMeReads(h)

        await model.homeViewer.load(model: model, region: "US")

        #expect(await homeMeReads(h) == before + 1)
    }
}
