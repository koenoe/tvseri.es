@testable import Core
import Foundation
import Testing

@MainActor
struct SeriesMutationsTests {
    // MARK: - Episode.Ref, EpisodeMark, DurationFormat

    @Test func episodeRefFormattingOrderingAndRanges() {
        let s1e2 = Episode.Ref(seasonNumber: 1, episodeNumber: 2)
        let s1e10 = Episode.Ref(seasonNumber: 1, episodeNumber: 10)
        let s2e1 = Episode.Ref(seasonNumber: 2, episodeNumber: 1)

        #expect(s1e2.code == "S01E02")
        #expect(s1e2.shortCode == "E02")
        #expect(s1e10.code == "S01E10")
        #expect(s1e2 < s1e10)
        #expect(s1e10 < s2e1)
        #expect(Episode.Ref.codeRange([]) == "")
        #expect(Episode.Ref.codeRange([s1e2]) == "S01E02")
        #expect(Episode.Ref.codeRange([s1e2, s1e10, s2e1]) == "S01E02–S02E01")
    }

    @Test func episodeMarkPredicatesCoverAllCases() {
        #expect(EpisodeMark.watched.isWatched)
        #expect(EpisodeMark.undated.isWatched)
        #expect(!EpisodeMark.open.isWatched)
        #expect(!EpisodeMark.next.isWatched)
        #expect(!EpisodeMark.skipped.isWatched)
        #expect(!EpisodeMark.unaired.isWatched)

        #expect(EpisodeMark.open.isOpen)
        #expect(EpisodeMark.next.isOpen)
        #expect(!EpisodeMark.watched.isOpen)
        #expect(!EpisodeMark.skipped.isOpen)
        #expect(!EpisodeMark.unaired.isOpen)

        #expect(!EpisodeMark.unaired.isAired)
        #expect(EpisodeMark.open.isAired)
    }

    @Test func durationFormatFormatsMinutesAndHours() {
        #expect(DurationFormat.minutes(0) == "0m")
        #expect(DurationFormat.minutes(-5) == "0m")
        #expect(DurationFormat.minutes(45) == "45m")
        #expect(DurationFormat.minutes(60) == "1h")
        #expect(DurationFormat.minutes(95) == "1h 35m")
    }

    // MARK: - SeriesAction.plan()

    @Test func watchlistGuardBlocksAlreadyStartedSeries() {
        let blocked = SeriesAction.toggleWatchlist(currentlyOn: false, started: true).plan()
        #expect(blocked == .blocked(message: "You’ve already started this series"))

        let blockedSeen = SeriesAction.toggleWatchlist(currentlyOn: false, started: true, allWatched: true).plan()
        #expect(blockedSeen == .blocked(message: "You’ve already seen this series"))

        // Removing from watchlist is still allowed even if started (quiet by default on Hero/Remote).
        let remove = SeriesAction.toggleWatchlist(currentlyOn: true, started: true).plan()
        if case let .run(plan) = remove {
            let (command, message, undo) = (plan.commands.first, plan.message, plan.undo.first)
            #expect(command == .setInList(list: .watchlist, value: false))
            #expect(message == nil)
            #expect(undo == .setInList(list: .watchlist, value: true))
        } else {
            Issue.record("Expected .run when removing from watchlist")
        }
    }

    @Test func stopSnoozeWaitAndNextProduceCanonicalPlansWithUndo() {
        let fixedNow = Date(timeIntervalSince1970: 1_700_000_000)

        let nextRef = Episode.Ref(seasonNumber: 3, episodeNumber: 5)
        if case let .run(plan) = SeriesAction.markNext(nextEpisode: nextRef, nextMeta: "S03E05").plan() {
            let (cmd, msg, undo) = (plan.commands.first, plan.message, plan.undo.first)
            #expect(cmd == .markNext)
            #expect(msg == "Marked S03E05 watched")
            #expect(undo == .unmarkEpisodes([nextRef]))
        } else {
            Issue.record("Expected .run for markNext")
        }

        let waitKey = SeriesMe.Remote.WaitKey(
            disabled: false,
            finaleDate: "2026-08-01",
            label: "Wait to binge",
            latched: false,
            meta: "Finale Aug 1",
            seasonNumber: 4
        )
        if case let .run(plan) = SeriesAction.toggleWaitToBinge(wait: waitKey).plan() {
            let (cmd, msg, undo) = (plan.commands.first, plan.message, plan.undo.first)
            #expect(cmd == .prefs(.init(waitSeason: .some(4))))
            #expect(msg == "Waiting to binge Season 4")
            #expect(undo == .prefs(.init(waitSeason: .null)))
        } else {
            Issue.record("Expected .run for wait to binge")
        }

        if case let .run(plan) = SeriesAction.toggleSnooze(latched: false, previousUntil: nil, wasWaitingSeason: 4, title: "The Bear", now: fixedNow).plan() {
            let (cmd, msg, undo) = (plan.commands.first, plan.message, plan.undo.first)
let expectedBack = Date(timeIntervalSince1970: fixedNow.timeIntervalSince1970 + 90 * 86_400)
            #expect(cmd == .prefs(.init(paused: .some("snooze"))))
            #expect(msg == "Snoozed The Bear · back \(WatchDateCalendar.formatMonthDay(expectedBack))")
            #expect(undo == .prefs(.init(paused: .null, waitSeason: .some(4))))
        } else {
            Issue.record("Expected .run for snooze")
        }

        if case let .run(plan) = SeriesAction.toggleStop(
            latched: false,
            wasWaitingSeason: 4,
            title: "The Bear",
            meta: "Keeps your place at S03E05"
        ).plan() {
            let (cmd, msg, undo) = (plan.commands.first, plan.message, plan.undo.first)
            #expect(cmd == .prefs(.init(paused: .some("stop"))))
            #expect(msg == "Stopped The Bear at S03E05")
            #expect(undo == .prefs(.init(paused: .null, waitSeason: .some(4))))
        } else {
            Issue.record("Expected .run for stop")
        }
    }

    @Test func prefsPatchEncodesOnlyUpdateSeriesPrefsSchemaKeys() throws {
        let cmd = SeriesMarkCommand.prefs(.init(
            firstTrackingAnswered: true,
            neverAskBefore: true,
            paused: .some("snooze"),
            skip: ["S01E02"],
            unskip: ["S01E03"],
            waitSeason: .some(4)
        ))
        let data = try JSONEncoder().encode(cmd)
        let json = try #require(JSONSerialization.jsonObject(with: data) as? [String: Any])
        let patch = try #require(json["patch"] as? [String: Any])
        #expect(Set(patch.keys) == ["firstTrackingAnswered", "neverAskBefore", "paused", "skip", "unskip", "waitSeason"])
        #expect(patch["firstTrackingAnswered"] as? Bool == true)
        #expect(patch["waitSeason"] as? Int == 4)
        #expect(patch["paused"] as? String == "snooze")
        #expect(patch["snoozedUntil"] == nil)

        // Null waitSeason and null paused encode explicit JSON nulls cleanly.
        let resetCmd = SeriesMarkCommand.prefs(.init(paused: .null, waitSeason: .null))
        let resetJson = try #require(JSONSerialization.jsonObject(with: JSONEncoder().encode(resetCmd)) as? [String: Any])
        let resetPatch = try #require(resetJson["patch"] as? [String: Any])
        #expect(Set(resetPatch.keys) == ["paused", "waitSeason"])
        #expect(resetPatch["paused"] is NSNull)
        #expect(resetPatch["waitSeason"] is NSNull)
    }

    // MARK: - Season & SeriesMutations reducers

    @Test func seasonMutationKeepsLineAndGroupedTilesInSync() throws {
        var season = try JSONDecoder().decode(Season.self, from: Contract.data("app/season/next-up.json"))
        guard let focus = season.focus?.episode else {
            Issue.record("Fixture must have a focus episode")
            return
        }

        // Open episodes strictly before focus exist if any open tile precedes it.
        let beforeFocus = season.openEpisodes(before: focus.episodeNumber)
        #expect(beforeFocus.allSatisfy { $0.episodeNumber < focus.episodeNumber })

        // Marking focus episode moves it into watched and immediately promotes
        // the next open episode to UP NEXT focus + cyan `.next` on the season line.
        SeriesMutations.apply(.markEpisodes([.init(ref: focus.ref, when: .now)]), to: &season)
        #expect(season.line.first(where: { $0.episodeNumber == focus.episodeNumber })?.mark == .watched)
        #expect(season.episode(numbered: focus.episodeNumber)?.mark == .watched)
        #expect(season.episode(numbered: focus.episodeNumber)?.record != nil)
        #expect(season.focus?.episode.episodeNumber != focus.episodeNumber)

        // Skipping updates both the tile and the line.
        SeriesMutations.apply(.prefs(.init(skip: [focus.code])), to: &season)
        #expect(season.line.first(where: { $0.episodeNumber == focus.episodeNumber })?.mark == .skipped)
        #expect(season.episode(numbered: focus.episodeNumber)?.mark == .skipped)

        // Unskipping returns to open and restores it as UP NEXT focus (first open episode).
        SeriesMutations.apply(.prefs(.init(unskip: [focus.code])), to: &season)
        #expect(season.focus?.episode.episodeNumber == focus.episodeNumber)
        #expect(season.line.first(where: { $0.episodeNumber == focus.episodeNumber })?.mark == .next)

        // Seeded episode inherits season's episode metadata.
        let seeded = season.seededEpisode(for: focus.ref)
        #expect(seeded?.code == focus.code)
        #expect(seeded?.title == focus.title)
    }

    @Test func appModelApplyMutationUpdatesOptimisticallyOnFrameZeroAndRevertsOnFailure() async throws {
        let h = Harness()
        try await h.signIn()
        let seriesMeData = try Contract.data("app/series-me/partway.json")
        let initialMe = try JSONDecoder().decode(SeriesMe.self, from: seriesMeData)
        let model = h.model()
        model.recordSeriesMe(initialMe, for: 136315)

        let gate = ManualGate()
        await h.server.onAPIPath { path in
            if path == "/api/app/series/136315/marks" {
                await gate.wait()
            }
        }
        await h.server.answerAPI { request in
            if request.url?.path() == "/api/app/series/136315/marks" {
                return (500, [:], Data(#"{"error":"ServerError"}"#.utf8))
            }
            return (404, [:], Data())
        }

        let wasFav = initialMe.lists.favourite
        let task = Task {
            try await model.applyMutation(136315, region: "GB", command: .setInList(list: .favorites, value: !wasFav))
        }

        // Wait until the POST hits the gate: optimistic state must ALREADY be visible.
        await gate.waitUntilEntered()
        #expect(model.liveSeriesMe[136315]?.lists.favourite == !wasFav)
        #expect(model.lastMutation?.stage == .optimistic)

        // Release the 500 failure: liveSeriesMe must roll back to `wasFav`.
        await gate.release()
        await #expect(throws: LoadError.self) {
            _ = try await task.value
        }
        #expect(model.liveSeriesMe[136315]?.lists.favourite == wasFav)
        #expect(model.lastMutation?.stage == .reverted)
    }

    @Test func optimisticMarkClampsToAiredCountAndPreservesSkippedInScope() throws {
        var me = try JSONDecoder().decode(SeriesMe.self, from: Contract.data("app/series-me/partway.json"))
        let aired = me.airedCount
        SeriesMutations.apply(.markEpisodes([
            .init(ref: Episode.Ref(seasonNumber: 3, episodeNumber: 5), when: .now),
        ]), to: &me, newWatchedCount: 0)
        #expect(me.watchedCount == 21)

        SeriesMutations.apply(.markEpisodes(
            (1...aired + 10).map { .init(ref: Episode.Ref(seasonNumber: 1, episodeNumber: $0), when: .now) }
        ), to: &me)
        #expect(me.watchedCount == aired)

        var season = try JSONDecoder().decode(Season.self, from: Contract.data("app/season/next-up.json"))
        let focusCode = try #require(season.focus?.episode.code)
        let focusNum = try #require(season.focus?.episode.episodeNumber)
        season.setSkipped(true, codes: [focusCode])
        season.setMarkForAllAired(.watched)
        #expect(season.episode(numbered: focusNum)?.mark == .skipped)
    }
}
