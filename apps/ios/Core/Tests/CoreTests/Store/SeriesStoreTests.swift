@testable import Core
import Foundation
import Observation
import Synchronization
import Testing

/// The one store: a series' base as the server last answered, with the
/// writes still pending drawn on top, the web's model.
@MainActor
struct SeriesStoreTests {
    private let bear = 136315
    private let e5 = Episode.Ref(seasonNumber: 3, episodeNumber: 5)
    private let e6 = Episode.Ref(seasonNumber: 3, episodeNumber: 6)

    private func store() throws -> (SeriesStore, FakeSeriesBackend) {
        let backend = FakeSeriesBackend()
        let store = SeriesStore(backend: backend)
        store.seed(
            bear,
            me: try Fixture.decode(SeriesMe.self, "app/series-me/partway.json"),
            season: try Fixture.decode(Season.self, "app/season/next-up.json")
        )
        return (store, backend)
    }

    private func mark(_ ref: Episode.Ref) -> MarkPlan {
        MarkPlan(commands: [.markEpisodes([.init(ref: ref, when: .now)])])
    }

    /// The answer to marking `ref`: the fixture's, with the count the server would say.
    private func answer(watched count: Int) throws -> SeriesMarkResult {
        try Fixture.markResult("mark-episodes") { object in
            var series = object["series"] as? [String: Any] ?? [:]
            series["watchedCount"] = count
            object["series"] = series
        }
    }

    @Test func aMarkShowsAtOnceAndTheAnswerBecomesTheBase() async throws {
        let (store, backend) = try store()
        let entry = store.entry(bear)
        #expect(entry.me?.watchedCount == 21)

        let press = Task { await store.press(bear, mark(e5)) }
        await backend.until(sent: 1)

        #expect(entry.me?.watchedCount == 22)
        #expect(entry.seasons[3]?.episode(numbered: 5)?.mark.isWatched == true)

        await backend.answer(try Fixture.markResult("mark-episodes"))
        let result = await press.value

        #expect(result.outcome == .saved)
        #expect(result.toast == "Marked S03E05 Children · Just now")
        #expect(result.undo == [.unmarkEpisodes([e5])])
        #expect(entry.me?.watchedCount == 22)
        #expect(entry.seasons[3]?.episode(numbered: 6)?.mark == .next)
        #expect(entry.pendingCommands.isEmpty)
        #expect(backend.reads.isEmpty, "an answer that carries the series reads nothing again")
    }

    @Test func overlappingWritesOnOneSeriesNeverFlash() async throws {
        let (store, backend) = try store()
        let entry = store.entry(bear)

        let first = Task { await store.press(bear, mark(e5)) }
        await backend.until(sent: 1)
        let second = Task { await store.press(bear, mark(e6)) }
        await Task.yield()
        #expect(entry.me?.watchedCount == 23)
        // One at a time, in order: the second waits for the first's answer.
        #expect(backend.sent.count == 1)

        // The first answer is the base; the second stays drawn on it: 22 + 1, never 22.
        await backend.answer(try answer(watched: 22))
        #expect(entry.me?.watchedCount == 23)
        #expect(entry.seasons[3]?.episode(numbered: 6)?.mark.isWatched == true)

        await backend.until(sent: 1)
        #expect(backend.sent.map(\.input.command.refs) == [[e5], [e6]])
        await backend.answer(try answer(watched: 23))
        _ = await (first.value, second.value)
        #expect(entry.me?.watchedCount == 23)
    }

    @Test func aFailureTakesBackOnlyItsOwnWriteAndKeepsTheOthersDrawn() async throws {
        let (store, backend) = try store()
        let entry = store.entry(bear)

        let first = Task { await store.press(bear, mark(e5)) }
        await backend.until(sent: 1)
        let second = Task { await store.press(bear, MarkPlan(commands: [.setInList(list: .favorites, value: false)])) }
        await Task.yield()
        #expect(entry.me?.lists.favourite == false)
        #expect(entry.me?.watchedCount == 22)

        await backend.fail()
        let failed = await first.value

        #expect(failed.outcome == .failed(savedSome: false))
        #expect(failed.failureMessage == MarkingCopy.errorMessage)
        #expect(entry.me?.watchedCount == 21, "its own mark is taken back")
        #expect(entry.me?.lists.favourite == false, "the later write stays drawn")
        #expect(entry.seasons[3]?.episode(numbered: 5)?.mark == .next)

        await backend.answer(try answer(watched: 21))
        _ = await second.value
    }

    @Test func aPressThatFailsPartWayNeverSendsItsLaterWritesAndUndoesWhatSaved() async throws {
        let (store, backend) = try store()
        let entry = store.entry(bear)
        let plan = MarkPlan(commands: [
            .markEpisodes([.init(ref: e5, when: .now)]),
            .unmarkEpisodes([Episode.Ref(seasonNumber: 3, episodeNumber: 4)]),
            .prefs(.init(neverAskBefore: true)),
        ])

        let press = Task { await store.press(bear, plan) }
        await backend.answer(try Fixture.markResult("mark-episodes"))
        await backend.fail()
        let result = await press.value

        #expect(result.outcome == .failed(savedSome: true))
        #expect(result.failureMessage == MarkingCopy.partialMessage)
        #expect(result.undo == [.unmarkEpisodes([e5])])
        #expect(backend.sent.count == 2, "the third write is never sent")
        #expect(entry.pendingCommands.isEmpty)
        #expect(entry.me?.neverAskBefore == false)
    }

    @Test func undoPostsEachAnswersUndoNewestFirstAndKeepsTheSyncsRecord() async throws {
        let (store, backend) = try store()
        let fishes = Episode.Ref(seasonNumber: 2, episodeNumber: 6)
        let plan = MarkPlan(commands: [.prefs(.init(neverAskBefore: true)), .unmarkEpisodes([fishes])])

        let press = Task { await store.press(bear, plan) }
        await backend.answer(try Fixture.markResult("mark-episodes") { $0["undo"] = [["kind": "prefs", "patch": ["neverAskBefore": false]]] })
        await backend.answer(try Fixture.markResult("unmark-episodes"))
        let result = await press.value

        guard case let .markEpisodes(items)? = result.undo.first, case let .restore(record)? = items.first?.when else {
            Issue.record("the unmark's Undo comes first")
            return
        }
        #expect(record.source == "netflix-sync")
        #expect(result.undo.last == .prefs(.init(neverAskBefore: false)))

        let undo = Task { await store.undo(bear, result.undo) }
        await backend.answer(try Fixture.markResult("restore"))
        await backend.answer(try Fixture.markResult("restore"))
        let undone = await undo.value

        #expect(backend.sent.suffix(2).map(\.input.command) == result.undo)
        let posted = try JSONSerialization.jsonObject(with: JSONEncoder().encode(backend.sent[2].input)) as? [String: Any]
        let when = ((posted?["episodes"] as? [[String: Any]])?.first?["when"]) as? [String: Any]
        #expect(when?["source"] as? String == "netflix-sync")
        #expect((when?["importId"] as? String)?.hasPrefix("netflix-sync:") == true)
        #expect(undone.toast == nil, "an Undo says nothing")
        #expect(undone.undo.isEmpty)
    }

    @Test func aMarkThatEndedAStopIsUndoneByStoppingAgain() async throws {
        let backend = FakeSeriesBackend()
        let store = SeriesStore(backend: backend)
        store.seed(bear, me: try Fixture.decode(SeriesMe.self, "app/series-me/stopped.json"))
        let entry = store.entry(bear)
        #expect(entry.me?.remote.stop.latched == true)

        let press = Task { await store.press(bear, mark(e5)) }
        await backend.answer(try Fixture.markResult("mark-ended-stop"))
        let result = await press.value

        #expect(result.toast == "Marked S03E05 Children · Just now · Watching again")
        #expect(entry.me?.remote.stop.latched == false)
        #expect(entry.library?.stopped == false)
        #expect(result.undo == [.unmarkEpisodes([e5]), .prefs(.init(paused: .some("stop")))])

        let undo = Task { await store.undo(bear, result.undo) }
        await backend.until(sent: 1)
        #expect(entry.me?.remote.stop.latched == true, "the Undo draws the stop at once")
        #expect(entry.library?.stopped == true)
        await backend.answer(try Fixture.decode(SeriesMarkResult.self, "app/series-marks/restore.json") { object in
            var series = object["series"] as? [String: Any] ?? [:]
            var remote = series["remote"] as? [String: Any] ?? [:]
            var stop = remote["stop"] as? [String: Any] ?? [:]
            stop["latched"] = true
            remote["stop"] = stop
            series["remote"] = remote
            object["series"] = series
        })
        await backend.answer(try Fixture.markResult("restore"))
        _ = await undo.value
        #expect(backend.sent.suffix(2).map(\.input.command) == result.undo)
    }

    @Test func aWriteThatSavedButWasntReadBackIsKeptAndReadAgain() async throws {
        let (store, backend) = try store()
        let entry = store.entry(bear)
        var fresh = try Fixture.decode(SeriesMe.self, "app/series-me/partway.json")
        fresh.watchedCount = 22
        backend.meAnswer = fresh

        let press = Task { await store.press(bear, mark(e5)) }
        await backend.fail(.savedUnread)
        let result = await press.value

        #expect(result.outcome == .savedUnread)
        #expect(result.saved)
        #expect(entry.me?.watchedCount == 22, "never taken back")
        #expect(entry.seasons[3]?.episode(numbered: 5)?.mark.isWatched == true)
        await backend.settle()
        #expect(backend.reads.first == "me")
        #expect(backend.reads.contains("season 3"))
    }

    @Test func aReadThatStartedBeforeAWriteAnsweredNeverReplacesIt() async throws {
        let (store, backend) = try store()
        let entry = store.entry(bear)
        let stamp = entry.readStamp
        let stale = try Fixture.decode(SeriesMe.self, "app/series-me/partway.json")

        let press = Task { await store.press(bear, mark(e5)) }
        await backend.answer(try answer(watched: 22))
        _ = await press.value
        store.receive(bear, me: stale, stamp: stamp)

        #expect(entry.me?.watchedCount == 22)
        // A read that starts now is taken.
        store.receive(bear, me: stale, stamp: entry.readStamp)
        #expect(entry.me?.watchedCount == 21)
    }

    @Test func aSecondPressOnAnEpisodeStillSavingWritesNothing() async throws {
        let (store, backend) = try store()

        let first = Task { await store.press(bear, mark(e5)) }
        await backend.until(sent: 1)
        let second = await store.press(bear, mark(e5))

        #expect(second.outcome == .refused)
        await backend.answer(try Fixture.markResult("mark-episodes"))
        _ = await first.value
        #expect(backend.sent.count == 1)
    }

    @Test func aSeasonTheAnswerLeftOutIsDrawnAsWrittenThenReadAgainOnce() async throws {
        let (store, backend) = try store()
        let entry = store.entry(bear)

        let press = Task { await store.press(bear, mark(e5)) }
        await backend.answer(try Fixture.markResult("mark-episodes") { $0["seasons"] = [] })
        _ = await press.value

        #expect(entry.seasons[3]?.episode(numbered: 5)?.mark.isWatched == true)
        await backend.settle()
        #expect(backend.reads == ["season 3"])
    }

    @Test func aQuietPressSaysNothingOnceSaved() async throws {
        let (store, backend) = try store()

        let press = Task { await store.press(bear, MarkPlan(commands: [.setInList(list: .favorites, value: false)], quiet: true)) }
        await backend.answer(try Fixture.markResult("mark-episodes"))
        let result = await press.value

        #expect(result.toast == nil)
        #expect(!result.undo.isEmpty)
    }

    @Test func thePressesButtonWordsItsToastAndRidesOnItsFirstWrite() async throws {
        let (store, backend) = try store()
        let plan = MarkPlan(
            commands: [.markEpisodes([.init(ref: e5, when: .now)]), .unmarkEpisodes([Episode.Ref(seasonNumber: 3, episodeNumber: 7)])],
            via: .markUpTo(e5, when: .now)
        )

        let press = Task { await store.press(bear, plan) }
        await backend.answer(try Fixture.markResult("mark-episodes") { $0["toast"] = ["title": "Marked up to S03E05 · Just now · unmarked S03E07"] })
        await backend.answer(try Fixture.markResult("unmark-episodes"))
        let result = await press.value

        #expect(backend.sent.map(\.input.via) == [.markUpTo(e5, when: .now), nil])
        #expect(result.toast == "Marked up to S03E05 · Just now · unmarked S03E07")
    }

    @Test func aMarkRerendersOnlyTheViewsOfItsOwnSeries() async throws {
        let (store, backend) = try store()
        let other = store.entry(1399)
        store.seed(1399, me: try Fixture.decode(SeriesMe.self, "app/series-me/new.json"))
        let otherChanged = Mutex(false)
        withObservationTracking {
            _ = other.me
            _ = other.seasons
            _ = other.library
        } onChange: {
            otherChanged.withLock { $0 = true }
        }
        let bearChanged = Mutex(false)
        withObservationTracking {
            _ = store.entry(bear).me
        } onChange: {
            bearChanged.withLock { $0 = true }
        }

        let press = Task { await store.press(bear, mark(e5)) }
        await backend.answer(try Fixture.markResult("mark-episodes"))
        _ = await press.value

        #expect(bearChanged.withLock { $0 })
        #expect(!otherChanged.withLock { $0 })
    }

    @Test func aReadRefusedByAWriteIsReadAgainOnceTheWritesGoQuiet() async throws {
        let (store, backend) = try store()
        let entry = store.entry(bear)
        backend.seasonAnswer = try Fixture.decode(Season.self, "app/season/airing.json")
        let stamp = entry.readStamp

        let press = Task { await store.press(bear, mark(e5)) }
        await backend.until(sent: 1)
        // Season 4's read left before the write and answers while it is out.
        let taken = store.receive(bear, season: try Fixture.decode(Season.self, "app/season/airing.json"), number: 4, stamp: stamp)
        #expect(!taken)
        #expect(entry.seasons[4] == nil)

        await backend.answer(try Fixture.markResult("mark-episodes"))
        _ = await press.value
        await backend.settle()
        #expect(backend.reads == ["season 4"])
        #expect(entry.seasons[4] != nil)
    }

    // MARK: Owed reads

    private func favourite(_ value: Bool) -> MarkPlan {
        MarkPlan(commands: [.setInList(list: .favorites, value: value)])
    }

    /// Offline as the owed season is read: it stays owed, and is read with
    /// the next write that settles rather than at once (no loop on a dead
    /// connection).
    @Test func anOwedReadThatFailsIsMadeAgainAfterTheNextWrite() async throws {
        let (store, backend) = try store()
        let press = Task { await store.press(bear, mark(e5)) }
        await backend.answer(try Fixture.markResult("mark-episodes") { $0["seasons"] = [] })
        _ = await press.value
        await backend.settle()
        #expect(backend.reads == ["season 3"])

        let next = Task { await store.press(bear, favourite(false)) }
        await backend.answer(try Fixture.markResult("mark-episodes") { $0["seasons"] = [] })
        _ = await next.value
        await backend.settle()

        #expect(backend.reads == ["season 3", "season 3"])
    }

    /// A write that begins and settles while the owed season is read: the
    /// answer may predate it, so the season is read again.
    @Test func anOwedReadAWriteOvertookIsMadeAgain() async throws {
        let (store, backend) = try store()
        let entry = store.entry(bear)
        let gate = ManualGate()
        backend.seasonGate = gate
        backend.seasonAnswer = try Fixture.decode(Season.self, "app/season/next-up.json")
        let press = Task { await store.press(bear, mark(e5)) }
        await backend.answer(try Fixture.markResult("mark-episodes") { $0["seasons"] = [] })
        _ = await press.value
        await gate.waitUntilEntered()

        let next = Task { await store.press(bear, favourite(false)) }
        await backend.answer(try Fixture.markResult("mark-episodes") { $0["seasons"] = [] })
        _ = await next.value
        #expect(entry.seasons[3]?.episode(numbered: 5)?.mark.isWatched == true)
        await gate.release()
        await backend.settle()

        #expect(backend.reads == ["season 3", "season 3"])
        #expect(entry.seasons[3] == backend.seasonAnswer, "the second read, made after the write, is taken")
    }

    /// A read refused because a write was out, and that write then fails.
    @Test func aReadRefusedByAWriteThatFailsIsReadAgain() async throws {
        let (store, backend) = try store()
        let entry = store.entry(bear)
        let airing = try Fixture.decode(Season.self, "app/season/airing.json")
        backend.seasonAnswer = airing
        let stamp = entry.readStamp

        let press = Task { await store.press(bear, mark(e5)) }
        await backend.until(sent: 1)
        #expect(!store.receive(bear, season: airing, number: 4, stamp: stamp))
        await backend.fail()
        _ = await press.value
        await backend.settle()

        #expect(backend.reads == ["season 4"])
        #expect(entry.seasons[4] != nil)
    }

    @Test func endingTheSessionEmptiesEachSeriesInPlace() throws {
        let (store, _) = try store()
        let entry = store.entry(bear)

        store.reset()

        #expect(store.entry(bear) === entry, "an open page keeps drawing the one it holds")
        #expect(entry.me == nil)
        #expect(entry.seasons.isEmpty)
        store.seed(bear, me: try Fixture.decode(SeriesMe.self, "app/series-me/partway.json"))
        #expect(entry.me?.watchedCount == 21)
    }

    @Test func anEpisodeReadOnItsOwnIsDrawnAsReadUntilAWriteChangesIt() async throws {
        let (store, backend) = try store()
        let entry = store.entry(bear)
        let episode = try Fixture.decode(Episode.self, "app/episode/next-up.json")
        let stamp = entry.readStamp

        // Nothing written: exactly as read, its own words kept.
        #expect(entry.drawn(episode, since: stamp) == episode)
        #expect(entry.drawn(episode, since: nil) == episode)

        let press = Task { await store.press(bear, mark(e5)) }
        await backend.until(sent: 1)
        #expect(entry.drawn(episode, since: stamp).mark.isWatched)

        await backend.answer(try Fixture.markResult("mark-episodes"))
        _ = await press.value
        #expect(entry.drawn(episode, since: stamp).mark.isWatched)
    }

    /// An episode sheet's own copy on the device isn't written by a mark:
    /// stepped back to, it draws the mark the store knows, also offline.
    @Test func aKeptEpisodeDrawsTheMarkMadeSince() async throws {
        let (store, backend) = try store()
        let entry = store.entry(bear)
        let kept = try Fixture.decode(Episode.self, "app/episode/next-up.json")
        #expect(entry.drawn(kept, since: .kept) == kept, "nothing written: as kept")

        let press = Task { await store.press(bear, mark(e5)) }
        await backend.until(sent: 1)
        await backend.answer(try Fixture.markResult("mark-episodes"))
        _ = await press.value

        #expect(entry.drawn(kept, since: .kept).mark.isWatched)
    }

    /// Skeletons draw placeholder series with ids of 0 and below
    /// (`ProfilePlaceholders`): they never become series of the session.
    @Test(arguments: [0, -990003])
    func aPlaceholderIdIsNeverKeptReadOrWritten(id: Int) async throws {
        let (store, backend) = try store()
        let me = try Fixture.decode(SeriesMe.self, "app/series-me/partway.json")

        _ = store.entry(id)
        store.seed(id, me: me)
        store.receive(id, me: me)
        store.bulkSaved(.markEpisodes([.init(ref: e5, when: .now)]), seriesIds: [id])
        store.start(id, mark(e5))
        await backend.settle()

        #expect(store.existing(id) == nil)
        #expect(store.entry(id).me == nil)
        #expect(store.isWatched(e5, of: id) == false)
        #expect(store.placed.isEmpty)
        #expect(backend.sent.isEmpty)
    }
}
