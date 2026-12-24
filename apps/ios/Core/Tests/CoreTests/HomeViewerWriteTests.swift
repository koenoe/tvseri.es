@testable import Core
import Foundation
import Observation
import Synchronization
import Testing

/// How Home's lanes follow the store: a write moves a series between them at
/// once, the answer's placement settles it, and a failure takes back only
/// its own write. Home is never read again for a mark.
@MainActor
struct HomeViewerWriteTests {
    /// How many times `/home/me` was read.
    private final class Reads: Sendable {
        private let count = Mutex(0)
        func add() { count.withLock { $0 += 1 } }
        var value: Int { count.withLock { $0 } }
    }

    private static let series = 136_315

    private func homeMe(watchlist: [Int] = [], watched: [Int] = [], hidden: [Int] = []) -> Data {
        let list = { (ids: [Int]) in ids.map(String.init).joined(separator: ",") }
        return Data("""
        {
          "continueWatching": null,
          "day": "2026-12-09",
          "hiddenIds": [\(list(hidden))],
          "inProgressIds": [],
          "spotlightLines": {},
          "startedIds": [],
          "thisWeek": [],
          "watchedIds": [\(list(watched))],
          "watchlistIds": [\(list(watchlist))]
        }
        """.utf8)
    }

    /// The contract's member, with its first Continue card for The Bear.
    private func memberWithBear() throws -> HomeMe {
        try Fixture.decode(HomeMe.self, "app/home-me/member.json") { object in
            var lane = object["continueWatching"] as? [String: Any] ?? [:]
            var items = lane["items"] as? [[String: Any]] ?? []
            items[0]["seriesId"] = Self.series
            items[0]["season"] = 3
            items[0]["episode"] = 5
            items[0]["code"] = "S03E05"
            items[0]["totalCount"] = 10
            items[0]["watchedCount"] = 4
            items[0]["seasonDone"] = 4
            items[0]["airedCount"] = 4
            items[0]["toWatch"] = 6
            items[0]["lastWatchedCode"] = "S03E04"
            items[0]["lastWatchedService"] = "Netflix"
            lane["items"] = items
            object["continueWatching"] = lane
        }
    }

    private func seriesMe(watchlist: Bool = false, favourite: Bool = false, started: Bool = true) throws -> SeriesMe {
        var me = try JSONDecoder().decode(SeriesMe.self, from: Contract.data("app/series-me/partway.json"))
        me.lists = SeriesMe.Lists(favourite: favourite, watchlist: watchlist)
        me.started = started
        return me
    }

    /// Home on a store answered by hand.
    private func viewer(_ answer: HomeMe) -> (HomeViewer, SeriesStore, FakeSeriesBackend) {
        let backend = FakeSeriesBackend()
        let store = SeriesStore(backend: backend)
        let viewer = HomeViewer(defaults: UserDefaults(suiteName: "HomeViewerWriteTests.\(UUID())")!)
        viewer.store = store
        viewer.apply(answer, since: store.now)
        return (viewer, store, backend)
    }

    private func decode(_ data: Data) throws -> HomeMe {
        try JSONDecoder().decode(HomeMe.self, from: data)
    }

    // MARK: Lanes

    @Test func aMarkMovesTheContinueCardAtOnceAndThePlacementSettlesIt() async throws {
        let (viewer, store, backend) = viewer(try memberWithBear())
        let mark = MarkPlan(commands: [.markEpisodes([.init(ref: Episode.Ref(seasonNumber: 3, episodeNumber: 5), when: .now)])])

        let press = Task { await store.press(Self.series, mark) }
        await backend.until(sent: 1)
        let drawn = viewer.homeMe?.continueWatching?.items.first { $0.seriesId == Self.series }
        #expect(drawn?.code == "S03E06")
        #expect(drawn?.watchedCount == 5)
        // Its last watch is this one, no sync's.
        #expect(drawn?.lastWatchedLine(now: .now) == "Last watched S03E05 today")

        await backend.answer(try Fixture.markResult("mark-episodes"))
        _ = await press.value
        let placed = viewer.homeMe?.continueWatching?.items.first { $0.seriesId == Self.series }
        #expect(placed?.code == "S03E06")
        #expect(placed?.toWatch == 5)
        #expect(placed?.lastWatchedCode == "S03E05")
        #expect(placed?.lastWatchedService == nil)
        // The card's art stays Home's.
        #expect(placed?.backdrop == "https://assets.test/img/ep_bear_bd.jpg")
        #expect(viewer.inProgressIds.contains(Self.series))
    }

    @Test func thePlacedCardDrawsTheFactsLineTheServerWordedForIt() async throws {
        let (viewer, store, backend) = viewer(try memberWithBear())
        let before = try #require(viewer.homeMe?.continueWatching?.items.first { $0.seriesId == Self.series }?.facts)
        let mark = MarkPlan(commands: [.markEpisodes([.init(ref: Episode.Ref(seasonNumber: 3, episodeNumber: 5), when: .now)])])

        let press = Task { await store.press(Self.series, mark) }
        await backend.until(sent: 1)
        // While the write is out the line keeps the server's last words: the
        // app words no facts of its own.
        #expect(viewer.homeMe?.continueWatching?.items.first { $0.seriesId == Self.series }?.facts == before)

        let answer = try Fixture.markResult("mark-episodes")
        await backend.answer(answer)
        _ = await press.value
        let placed = viewer.homeMe?.continueWatching?.items.first { $0.seriesId == Self.series }
        #expect(placed?.facts.map(\.text) == ["28m", "5 left · 2h 20m"])
        #expect(placed?.facts == answer.placement?.upNextFacts)
    }

    @Test func aPlacementWithNothingLeftTakesTheSeriesOutOfContinueWatching() async throws {
        let (viewer, store, backend) = viewer(try memberWithBear())
        let before = viewer.homeMe?.continueWatching?.count ?? 0

        let press = Task { await store.press(Self.series, MarkPlan(commands: [.markScope(seasonNumber: nil, when: .now)])) }
        await backend.until(sent: 1)
        #expect(viewer.homeMe?.continueWatching?.items.contains { $0.seriesId == Self.series } == false)
        #expect(viewer.watchedIds.contains(Self.series))

        await backend.answer(try Fixture.markResult("mark-episodes") { object in
            var placement = object["placement"] as? [String: Any] ?? [:]
            var series = placement["series"] as? [String: Any] ?? [:]
            series["upNext"] = NSNull()
            series["library"] = ["favourite": true, "finished": true, "stopped": false, "watching": false, "watchlist": false]
            placement["series"] = series
            object["placement"] = placement
        })
        _ = await press.value

        #expect(viewer.homeMe?.continueWatching?.items.contains { $0.seriesId == Self.series } == false)
        #expect(viewer.homeMe?.continueWatching?.count == before - 1)
        #expect(viewer.watchedIds.contains(Self.series))
        #expect(!viewer.inProgressIds.contains(Self.series))
    }

    /// 577b8481c: a failed write put back more than its own change.
    @Test func anEarlierWriteFailingUnderALaterOneKeepsTheLaterAndThenGoesBackToBeforeBoth() async throws {
        let (viewer, store, backend) = viewer(try decode(homeMe()))
        let mark = MarkPlan(commands: [.markEpisodes([.init(ref: Episode.Ref(seasonNumber: 1, episodeNumber: 1), when: .now)])])

        let add = Task { await store.press(Self.series, MarkPlan(commands: [.setInList(list: .watchlist, value: true)])) }
        await backend.until(sent: 1)
        let marked = Task { await store.press(Self.series, mark) }
        await Task.yield()
        #expect(viewer.startedIds.contains(Self.series))
        #expect(viewer.hiddenIds.contains(Self.series))

        // The add fails while the mark is in flight: the mark's state stands.
        await backend.fail()
        _ = await add.value
        #expect(viewer.startedIds.contains(Self.series))
        #expect(viewer.hiddenIds.contains(Self.series))

        // The mark fails too: back to before both, not to the failed add.
        await backend.fail()
        _ = await marked.value
        #expect(!viewer.startedIds.contains(Self.series))
        #expect(!viewer.hiddenIds.contains(Self.series))
        #expect(!viewer.watchlistIds.contains(Self.series))
    }

    @Test func aFreshAnswerReadAfterTheWriteIsTheLanesBaseAgain() async throws {
        let (viewer, store, backend) = viewer(try decode(homeMe()))

        let add = Task { await store.press(Self.series, MarkPlan(commands: [.setInList(list: .watchlist, value: true)])) }
        await backend.answer(try Fixture.markResult("mark-episodes") { object in
            var placement = object["placement"] as? [String: Any] ?? [:]
            var series = placement["series"] as? [String: Any] ?? [:]
            series["library"] = ["favourite": false, "finished": false, "stopped": false, "watching": false, "watchlist": true]
            placement["series"] = series
            object["placement"] = placement
        })
        _ = await add.value
        #expect(viewer.watchlistIds.contains(Self.series))
        #expect(viewer.isOnWatchlist(Self.series))

        // An older answer (read before the write) never takes it back…
        viewer.apply(try decode(homeMe()), since: 0)
        #expect(viewer.watchlistIds.contains(Self.series))
        #expect(viewer.isOnWatchlist(Self.series))
        // …a newer one is the truth.
        viewer.apply(try decode(homeMe()), since: store.now)
        #expect(!viewer.watchlistIds.contains(Self.series))
        #expect(!viewer.isOnWatchlist(Self.series))
    }

    /// One control's question reads what the drawn set says, and redraws on
    /// the store's placing as the set does.
    @Test func oneSeriesWatchlistQuestionMatchesTheSetAndFollowsAPlacing() async throws {
        let (viewer, store, backend) = viewer(try decode(homeMe()))
        #expect(viewer.isOnWatchlist(Self.series) == viewer.watchlistIds.contains(Self.series))

        let fired = Mutex(false)
        withObservationTracking {
            _ = viewer.isOnWatchlist(Self.series)
        } onChange: {
            fired.withLock { $0 = true }
        }
        let add = Task { await store.press(Self.series, MarkPlan(commands: [.setInList(list: .watchlist, value: true)])) }
        await backend.answer(try Fixture.markResult("mark-episodes") { object in
            var placement = object["placement"] as? [String: Any] ?? [:]
            var series = placement["series"] as? [String: Any] ?? [:]
            series["library"] = ["favourite": false, "finished": false, "stopped": false, "watching": false, "watchlist": true]
            placement["series"] = series
            object["placement"] = placement
        })
        _ = await add.value

        #expect(fired.withLock { $0 })
        #expect(viewer.isOnWatchlist(Self.series))
        #expect(viewer.isOnWatchlist(Self.series) == viewer.watchlistIds.contains(Self.series))
    }

    @Test func aMarkThatMovesNoShelfNeverRerendersTheLanes() async throws {
        let (viewer, store, backend) = viewer(try decode(homeMe()))
        let mark = { (episode: Int) in MarkPlan(commands: [.markEpisodes([.init(ref: Episode.Ref(seasonNumber: 3, episodeNumber: episode), when: .now)])]) }
        // Placed once: watching, as every later mark leaves it.
        let first = Task { await store.press(Self.series, mark(5)) }
        await backend.answer(try Fixture.markResult("mark-episodes"))
        _ = await first.value
        #expect(viewer.inProgressIds.contains(Self.series))

        let fired = Mutex(false)
        withObservationTracking {
            _ = viewer.watchedIds
            _ = viewer.watchlistIds
            _ = viewer.hiddenIds
            _ = viewer.inProgressIds
        } onChange: {
            fired.withLock { $0 = true }
        }
        let second = Task { await store.press(Self.series, mark(6)) }
        await backend.answer(try Fixture.markResult("mark-episodes"))
        _ = await second.value

        #expect(!fired.withLock { $0 })
    }

    // MARK: The shared list press

    @Test func signedOutAPressAsksToSignIn() {
        let h = Harness()
        let model = h.model()
        #expect(model.pressList(.watchlist, seriesID: Self.series) {} == .signIn)
        #expect(model.listState(.watchlist, seriesID: Self.series).isOn == false)
    }

    @Test func beforeTheLibraryLoadsAnItemWithoutStateIsAGhostAndItsPressWaits() async throws {
        let h = Harness()
        try await h.signIn()
        let model = h.model()

        #expect(model.listState(.watchlist, seriesID: Self.series).isOn == nil)
        #expect(model.pressList(.watchlist, seriesID: Self.series) {} == .ignored)
        // An item that carries its own state shows it.
        #expect(model.listState(.watchlist, seriesID: Self.series, fallback: true).isOn == true)
    }

    @Test func theLibraryOverrulesAStaleItemOnceItLoads() async throws {
        let h = Harness()
        try await h.signIn()
        let body = homeMe(watchlist: [])
        await h.server.answerAPI { _ in (200, [:], body) }
        let model = h.model()
        await model.homeViewer.load(model: model, region: "GB")
        #expect(model.listState(.watchlist, seriesID: Self.series, fallback: true).isOn == false)
    }

    @Test func aPressShowsItsValueAtOnceAndTheOldOneAgainWhenItFails() async throws {
        let h = Harness()
        try await h.signIn()
        await h.server.answerAPI { _ in (500, [:], Data()) }
        let model = h.model()
        let (failure, failed) = AsyncStream.makeStream(of: Void.self)

        let outcome = model.pressList(.watchlist, seriesID: Self.series, fallback: true) { failed.finish() }

        #expect(outcome == .started)
        #expect(model.listState(.watchlist, seriesID: Self.series, fallback: true) == ListState(isOn: false, isBusy: true))
        #expect(model.pressList(.watchlist, seriesID: Self.series, fallback: true) {} == .ignored)
        for await _ in failure {}
        #expect(model.listState(.watchlist, seriesID: Self.series, fallback: true) == ListState(isOn: true, isBusy: false))
    }

    @Test func aFavouriteRemovalShowsOverAStaleItem() async throws {
        let h = Harness()
        try await h.signIn()
        let model = h.model()
        // The series as the store holds it says it's gone.
        model.seriesStore.seed(Self.series, me: try seriesMe(favourite: false))

        #expect(model.listState(.favorites, seriesID: Self.series, fallback: true).isOn == false)
    }

    @Test func addingAStartedSeriesToTheWatchlistIsRefused() async throws {
        let h = Harness()
        try await h.signIn()
        let body = homeMe(watched: [Self.series], hidden: [Self.series])
        await h.server.answerAPI { _ in (200, [:], body) }
        let model = h.model()
        await model.homeViewer.load(model: model, region: "GB")

        let outcome = model.pressList(.watchlist, seriesID: Self.series) {}

        #expect(outcome == .blocked("You’ve already seen this series"))
        #expect(model.listState(.watchlist, seriesID: Self.series).isBusy == false)
    }

    // MARK: Bulk writes

    @Test func aBulkWriteIsDrawnOnEachSeriesAndReloadsHomeOnce() async throws {
        let h = Harness()
        try await h.signIn()
        let reads = Reads()
        let bulk = try Contract.data("app/profile-bulk/favourites-add.json")
        let home = homeMe()
        await h.server.answerAPI { request in
            switch request.url?.path() {
            case "/api/app/home/me":
                reads.add()
                return (200, [:], home)
            case "/api/app/me/library/bulk": return (200, [:], bulk)
            default: return (500, [:], Data())
            }
        }
        let model = h.model()
        model.homeViewer.writeReloadDelay = .milliseconds(20)
        await model.homeViewer.load(model: model, region: "GB")
        model.seriesStore.seed(Self.series, me: try seriesMe(favourite: false))

        // The fixture's `updatedCount` is 1: the whole write landed.
        _ = try await model.applyBulkLibrary(action: .favouritesAdd, seriesIds: [Self.series])
        #expect(model.seriesStore.existing(Self.series)?.me?.lists.favourite == true)
        #expect(model.listState(.favorites, seriesID: Self.series).isOn == true)

        await model.homeViewer.writeReloadFinished()
        #expect(reads.value == 2)
    }
}
