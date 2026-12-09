@testable import Core
import Foundation
import Synchronization
import Testing

/// How Home's viewer state follows writes: overlapping writes to one series
/// (F5), a fresh answer landing while a write is in flight (F6), one reload
/// for a run of writes, the shared list press (F2/F3) and bulk writes (F10).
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

    private func seriesMe(watchlist: Bool = false, favourite: Bool = false, started: Bool = true) throws -> SeriesMe {
        var me = try JSONDecoder().decode(SeriesMe.self, from: Contract.data("app/series-me/partway.json"))
        me.lists = SeriesMe.Lists(favourite: favourite, watchlist: watchlist)
        me.started = started
        return me
    }

    /// A model with `/home/me` loaded, counting its reads.
    private func loaded(_ h: Harness, body: Data, reads: Reads? = nil) async throws -> AppModel {
        try await h.signIn()
        await h.server.answerAPI { request in
            if request.url?.path() == "/api/app/home/me" {
                reads?.add()
                return (200, [:], body)
            }
            return (500, [:], Data())
        }
        let model = h.model()
        model.homeViewer.writeReloadDelay = .milliseconds(20)
        await model.homeViewer.load(model: model, region: "GB")
        return model
    }

    private func event(_ id: UUID, _ command: SeriesMarkCommand, _ stage: AppModel.SeriesMutation.Stage) -> AppModel.SeriesMutation {
        AppModel.SeriesMutation(id: id, seriesID: Self.series, command: command, stage: stage)
    }

    // MARK: F5: two writes to one series

    @Test func anEarlierWriteFailingUnderALaterOneKeepsTheLaterAndHandsOnItsRollback() async throws {
        let h = Harness()
        let model = try await loaded(h, body: homeMe())
        let viewer = model.homeViewer
        let add = UUID()
        let mark = UUID()
        let markCommand = SeriesMarkCommand.markEpisodes([.init(ref: Episode.Ref(seasonNumber: 1, episodeNumber: 1), when: .now)])

        viewer.handleMutation(event(add, .setInList(list: .watchlist, value: true), .optimistic), model: model)
        viewer.handleMutation(event(mark, markCommand, .optimistic), model: model)
        #expect(viewer.startedIds.contains(Self.series))
        #expect(viewer.hiddenIds.contains(Self.series))

        // The add fails while the mark is in flight: the mark's state stands.
        viewer.handleMutation(event(add, .setInList(list: .watchlist, value: true), .reverted), model: model)
        #expect(viewer.startedIds.contains(Self.series))
        #expect(viewer.hiddenIds.contains(Self.series))

        // The mark fails too: back to before both, not to the failed add.
        viewer.handleMutation(event(mark, markCommand, .reverted), model: model)
        #expect(!viewer.startedIds.contains(Self.series))
        #expect(!viewer.hiddenIds.contains(Self.series))
        #expect(!viewer.watchlistIds.contains(Self.series))
    }

    @Test func anEarlierWriteFailingAfterALaterCommitNeverUndoesTheCommit() async throws {
        let h = Harness()
        let model = try await loaded(h, body: homeMe())
        let viewer = model.homeViewer
        let first = UUID()
        let second = UUID()
        let add = SeriesMarkCommand.setInList(list: .watchlist, value: true)

        viewer.handleMutation(event(first, add, .optimistic), model: model)
        viewer.handleMutation(event(second, add, .optimistic), model: model)
        viewer.handleMutation(event(second, add, .committed(try seriesMe(watchlist: true, started: false))), model: model)
        viewer.handleMutation(event(first, add, .reverted), model: model)

        #expect(viewer.watchlistIds.contains(Self.series))
    }

    @Test func anEarlierCommitNeverOverwritesALaterWriteStillInFlight() async throws {
        let h = Harness()
        let model = try await loaded(h, body: homeMe())
        let viewer = model.homeViewer
        let add = UUID()
        let remove = UUID()

        viewer.handleMutation(event(add, .setInList(list: .watchlist, value: true), .optimistic), model: model)
        viewer.handleMutation(event(remove, .setInList(list: .watchlist, value: false), .optimistic), model: model)
        viewer.handleMutation(
            event(add, .setInList(list: .watchlist, value: true), .committed(try seriesMe(watchlist: true, started: false))),
            model: model
        )

        #expect(!viewer.watchlistIds.contains(Self.series))
    }

    // MARK: F6: a fresh answer while a write is in flight

    @Test func aFreshAnswerWhileAWriteIsInFlightKeepsTheWriteThenTheSettleReloads() async throws {
        let h = Harness()
        let model = try await loaded(h, body: homeMe())
        let viewer = model.homeViewer
        let add = UUID()
        let command = SeriesMarkCommand.setInList(list: .watchlist, value: true)

        viewer.handleMutation(event(add, command, .optimistic), model: model)
        // An answer that left before the write landed.
        await viewer.load(model: model, region: "GB", force: true)
        #expect(viewer.watchlistIds.contains(Self.series))

        // The server has it now; the commit's reload brings that answer.
        let after = homeMe(watchlist: [Self.series], hidden: [Self.series])
        await h.server.answerAPI { _ in (200, [:], after) }
        viewer.handleMutation(event(add, command, .committed(try seriesMe(watchlist: true, started: false))), model: model)
        await viewer.writeReloadFinished()
        #expect(viewer.watchlistIds == [Self.series])
        #expect(viewer.homeMe?.watchlistIds == [Self.series])
    }

    // MARK: Debounce

    @Test func aRunOfWritesReloadsHomeOnceAfterTheLast() async throws {
        let h = Harness()
        let reads = Reads()
        let model = try await loaded(h, body: homeMe(), reads: reads)
        let viewer = model.homeViewer
        #expect(reads.value == 1)
        let me = try seriesMe()

        for _ in 0..<3 {
            let id = UUID()
            viewer.handleMutation(event(id, .markNext, .optimistic), model: model)
            viewer.handleMutation(event(id, .markNext, .committed(me)), model: model)
        }
        await viewer.writeReloadFinished()

        #expect(reads.value == 2)
    }

    // MARK: F2/F3: the shared list press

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
        let model = try await loaded(h, body: homeMe(watchlist: []))
        #expect(model.listState(.watchlist, seriesID: Self.series, fallback: true).isOn == false)
    }

    @Test func aPressShowsItsValueAtOnceAndTheOldOneAgainWhenItFails() async throws {
        let h = Harness()
        try await h.signIn()
        await h.server.answerAPI { _ in (500, [:], Data()) }
        let model = h.model()
        var failed = false

        let outcome = model.pressList(.watchlist, seriesID: Self.series, fallback: true) { failed = true }

        #expect(outcome == .started)
        #expect(model.listState(.watchlist, seriesID: Self.series, fallback: true) == ListState(isOn: false, isBusy: true))
        #expect(model.pressList(.watchlist, seriesID: Self.series, fallback: true) {} == .ignored)
        for _ in 0..<80 where !failed {
            try await Task.sleep(for: .milliseconds(25))
        }
        #expect(failed)
        #expect(model.listState(.watchlist, seriesID: Self.series, fallback: true) == ListState(isOn: true, isBusy: false))
    }

    @Test func aFavouriteRemovalShowsOverAStaleItem() async throws {
        let h = Harness()
        try await h.signIn()
        let model = h.model()
        // The series' own answer (what a commit leaves) says it's gone.
        model.recordSeriesMe(try seriesMe(favourite: false), for: Self.series)

        #expect(model.listState(.favorites, seriesID: Self.series, fallback: true).isOn == false)
    }

    @Test func addingAStartedSeriesToTheWatchlistIsRefused() async throws {
        let h = Harness()
        let model = try await loaded(h, body: homeMe(watched: [Self.series], hidden: [Self.series]))

        let outcome = model.pressList(.watchlist, seriesID: Self.series) {}

        #expect(outcome == .blocked("You’ve already seen this series"))
        #expect(model.listState(.watchlist, seriesID: Self.series).isBusy == false)
    }

    // MARK: F10: bulk writes

    @Test func aBulkWritePatchesEachSeriesAnswerAndReloadsHome() async throws {
        let h = Harness()
        let reads = Reads()
        let model = try await loaded(h, body: homeMe(), reads: reads)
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
        model.recordSeriesMe(try seriesMe(favourite: false), for: Self.series)

        // The fixture's `updatedCount` is 1: the whole write landed.
        _ = try await model.applyBulkLibrary(action: .favouritesAdd, seriesIds: [Self.series])
        #expect(model.liveSeriesMe[Self.series]?.lists.favourite == true)

        // Two asked, one updated: which one isn't said, so both are read again.
        model.recordSeriesMe(try seriesMe(favourite: false), for: 42)
        _ = try await model.applyBulkLibrary(action: .favouritesAdd, seriesIds: [Self.series, 42])
        #expect(model.liveSeriesMe[Self.series] == nil)
        #expect(model.liveSeriesMe[42] == nil)

        await model.homeViewer.writeReloadFinished()
        #expect(reads.value == 2)
    }
}
