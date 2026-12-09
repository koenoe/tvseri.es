@testable import Core
import Foundation
import Testing

/// Undo puts back exactly what a press changed, each record as it was (the
/// web's `restoreOps`), and the restore it sends is the server's shape.
struct SeriesUndoTests {
    private let now = Date(timeIntervalSince1970: 1_780_000_000)
    private let netflix = WatchRecord.Source(label: "Netflix sync", logo: "https://image.tmdb.org/n.png", name: "Netflix")
    private let plex = WatchRecord.Source(label: "Plex", logo: "https://image.tmdb.org/p.png", name: "Plex")

    private func ref(_ season: Int, _ episode: Int) -> Episode.Ref {
        Episode.Ref(seasonNumber: season, episodeNumber: episode)
    }

    private func item(
        _ season: Int,
        _ episode: Int,
        _ mark: EpisodeMark,
        at: Int64? = nil,
        source: WatchRecord.Source? = nil,
        runtime: Int = 0
    ) -> SeriesHistory.EpisodeItem {
        .init(
            airDate: "2024-01-01", airDateText: "Jan 1", code: ref(season, episode).code,
            dateUnknown: mark == .undated, episodeNumber: episode, mark: mark,
            runtime: runtime, source: source, title: "E\(episode)", watchedAt: at
        )
    }

    private func history(_ seasons: [(Int, [SeriesHistory.EpisodeItem])]) -> SeriesHistory {
        SeriesHistory(
            airedCount: seasons.reduce(0) { $0 + $1.1.filter(\.isAired).count },
            neverAskBefore: false,
            seasons: seasons.map { number, episodes in
                .init(
                    airedCount: episodes.filter(\.isAired).count,
                    episodes: episodes,
                    name: "Season \(number)",
                    seasonNumber: number,
                    skippedCount: episodes.filter { $0.mark == .skipped }.count,
                    watchedCount: episodes.filter(\.isWatched).count
                )
            },
            watchedCount: seasons.reduce(0) { $0 + $1.1.filter(\.isWatched).count }
        )
    }

    // MARK: Whole series (#1)

    @Test func undoOfAWholeSeriesMarkUnmarksOnlyWhatWasOpen() throws {
        let partway = try JSONDecoder().decode(SeriesHistory.self, from: Contract.data("app/series-history/partway.json"))

        guard case let .run(plan) = partway.scopePlan(season: nil, now: now) else {
            Issue.record("expected a mark")
            return
        }

        #expect(plan.commands == [.markScope(seasonNumber: nil, when: .now)])
        let open = partway.seasons.flatMap { season in
            season.episodes.filter(\.isOpen).map { ref(season.seasonNumber, $0.episodeNumber) }
        }
        #expect(open.first == ref(3, 5))
        #expect(plan.undo == [.unmarkEpisodes(open)])
        // Watched before the press (S01–S03E04) and the skipped S02E05 are never touched.
        let touched = Set(open)
        #expect(!touched.contains(ref(1, 1)))
        #expect(!touched.contains(ref(2, 5)))
        #expect(plan.followUp == .releaseDates(open, what: "the whole series"))
    }

    @Test func undoOfAWholeSeriesUnmarkRestoresEachRecordWithItsDateAndSource() {
        let done = history([
            (0, [item(0, 1, .watched, at: 1_600_000_000_000)]),
            (1, [
                item(1, 1, .watched, at: 1_700_000_000_000, source: netflix, runtime: 50),
                item(1, 2, .undated, source: plex),
                item(1, 3, .skipped),
                item(1, 4, .watched, at: 1_700_000_500_000),
            ]),
        ])

        guard case let .run(plan) = done.scopePlan(season: nil, now: now) else {
            Issue.record("expected an unmark")
            return
        }

        #expect(plan.commands == [.unmarkScope(seasonNumber: nil)])
        // Specials sit outside the whole series; the skipped one stays skipped.
        #expect(plan.undo == [.markEpisodes([
            .init(ref: ref(1, 1), when: .restore(.init(watchedAt: 1_700_000_000_000, source: "netflix-sync", runtime: 50))),
            .init(ref: ref(1, 2), when: .restore(.init(watchedAt: 1_780_000_000_000, dateUnknown: true, source: "plex"))),
            .init(ref: ref(1, 4), when: .restore(.init(watchedAt: 1_700_000_500_000))),
        ])])
        #expect(plan.message == "The whole series unmarked")
        // "I don't remember when" only marks: a finished series stays as it is.
        #expect(done.scopePlan(season: nil, when: .unknown, intent: .mark) == .blocked(message: "You’ve already seen this series"))
    }

    @Test func aConfirmedUnmarkAllUnmarksAPartlyWatchedSeriesAndUndoRestoresOnlyTheWatched() {
        let partly = history([(1, [
            item(1, 1, .watched, at: 1_700_000_000_000, source: plex),
            item(1, 2, .open),
            item(1, 3, .skipped),
        ])])

        guard case let .run(plan) = partly.scopePlan(season: nil, intent: .unmark, now: now) else {
            Issue.record("expected an unmark")
            return
        }

        #expect(plan.commands == [.unmarkScope(seasonNumber: nil)])
        #expect(plan.undo == [.markEpisodes([
            .init(ref: ref(1, 1), when: .restore(.init(watchedAt: 1_700_000_000_000, source: "plex"))),
        ])])
        // The eye on the same series marks what is open instead.
        guard case let .run(toggle) = partly.scopePlan(season: nil, now: now) else {
            Issue.record("expected a mark")
            return
        }
        #expect(toggle.commands == [.markScope(seasonNumber: nil, when: .now)])
        #expect(toggle.undo == [.unmarkEpisodes([ref(1, 2)])])
    }

    @Test func aWholeSeriesWithEverythingAiredSkippedIsBlocked() {
        let skipped = history([(1, [item(1, 1, .skipped), item(1, 2, .unaired)])])
        #expect(skipped.scopePlan(season: nil) == .blocked(message: "Everything aired is skipped"))
        let unaired = history([(1, [item(1, 1, .unaired)])])
        #expect(unaired.scopePlan(season: nil) == .nothing)
    }

    @Test func useReleaseDatesReDatesOnlyThePressedEpisodesAndUndoKeepsTheirRecords() {
        // After "Don't remember" marked S01E02 and S01E03; S01E01 was watched before.
        let after = history([(1, [
            item(1, 1, .watched, at: 1_700_000_000_000),
            item(1, 2, .undated),
            item(1, 3, .undated),
        ])])
        let pressed = [ref(1, 2), ref(1, 3)]

        let plan = MarkPlan.releaseDates(after.states(of: pressed, now: now), what: MarkingCopy.wholeShow, timeZone: TimeZone(secondsFromGMT: 0)!)

        #expect(plan.commands == [.markEpisodes(pressed.map { .init(ref: $0, when: .release(tzOffsetMinutes: 0)) })])
        let undated = MarkWhen.restore(.init(watchedAt: 1_780_000_000_000, dateUnknown: true))
        #expect(plan.undo == [.markEpisodes(pressed.map { .init(ref: $0, when: undated) })])
        #expect(plan.message == "Marked the whole series · Release dates")
    }

    // MARK: Restore (#2)

    @Test func restoreEncodesAsTheServersRestoreWhen() throws {
        let command = SeriesMarkCommand.markEpisodes([
            .init(ref: ref(2, 6), when: .restore(.init(watchedAt: 1_689_891_000_000, source: "netflix-sync", runtime: 2000))),
            .init(ref: ref(2, 3), when: .restore(.init(watchedAt: 1_780_000_000_000, dateUnknown: true))),
            .init(ref: ref(2, 7), when: .restore(.init(watchedAt: 1_735_333_380_000, source: "plex"))),
        ])
        let encoder = JSONEncoder()
        encoder.outputFormatting = .sortedKeys
        let json = try #require(String(data: encoder.encode(command), encoding: .utf8))

        #expect(json == #"{"episodes":[{"episodeNumber":6,"seasonNumber":2,"when":{"kind":"restore","runtime":1440,"source":"netflix-sync","watchedAt":1689891000000}},{"episodeNumber":3,"seasonNumber":2,"when":{"dateUnknown":true,"kind":"restore","watchedAt":1780000000000}},{"episodeNumber":7,"seasonNumber":2,"when":{"kind":"restore","provider":"Plex","source":"plex","watchedAt":1735333380000}}],"kind":"mark-episodes"}"#)
    }

    @Test func aSourceIsSentBackByItsWireValue() {
        #expect(netflix.wireValue == "netflix-sync")
        #expect(plex.wireValue == "plex")
        #expect(WatchRecord.Source(label: "Imported CSV", logo: nil, name: "Imported CSV").wireValue == "csv")
        #expect(WatchRecord.Source(label: "BBC iPlayer sync", logo: nil, name: "BBC iPlayer").wireValue == "bbc-sync")
        #expect(WatchRecord.Source(label: "Someday sync", logo: nil, name: "Someday").wireValue == nil)
    }

    @Test func undoOfAnUnmarkPutsTheTileBackWithItsDateAndSource() {
        let state = EpisodeState(
            ref: ref(2, 7),
            mark: .watched,
            record: WatchRecord(at: 1_735_333_380_000, source: plex, text: "Watched {when}").restore(undated: false, now: now)
        )

        let plan = MarkPlan.toggle(state, title: "Bolognese", openBefore: [], neverAskBefore: false)

        #expect(plan.commands == [.unmarkEpisodes([ref(2, 7)])])
        #expect(plan.undo == [.markEpisodes([.init(ref: ref(2, 7), when: .restore(.init(watchedAt: 1_735_333_380_000, source: "plex")))])])
        #expect(plan.message == "S02E07 Bolognese unmarked")
    }

    // MARK: The stop or wait a press ended

    private func seriesMe(stopped: Bool = false, waiting: Int? = nil) throws -> SeriesMe {
        var me = try JSONDecoder().decode(SeriesMe.self, from: Contract.data("app/series-me/partway.json"))
        me.remote.stop.latched = stopped
        if let waiting {
            me.remote.wait = .init(disabled: false, finaleDate: nil, label: "Waiting to binge", latched: true, meta: "", seasonNumber: waiting)
        }
        return me
    }

    @Test func undoStopsTheSeriesAgainLastOnceTheRecordsAreBack() throws {
        let restore = SeriesMarkCommand.markEpisodes([.init(ref: ref(3, 4), when: .restore(.init(watchedAt: 1_700_000_000_000)))])
        let undo = SeriesUndo.restoring(
            [restore, .unmarkEpisodes([ref(3, 5)])],
            before: try seriesMe(stopped: true),
            after: try seriesMe()
        )
        // Last: the API places the stop at the last watch, so the records go back first.
        #expect(undo == [restore, .unmarkEpisodes([ref(3, 5)]), .prefs(.init(paused: .some("stop")))])
    }

    @Test func undoWaitsForTheSeasonAgainAndNeverRepeatsWhatItsOwnUndoPutsBack() throws {
        let unmark = SeriesMarkCommand.unmarkEpisodes([ref(3, 5)])
        #expect(SeriesUndo.restoring([unmark], before: try seriesMe(waiting: 3), after: try seriesMe())
            == [unmark, .prefs(.init(waitSeason: .some(3)))])
        // Watching again's own Undo stops the series: nothing is added.
        let stopAgain = SeriesMarkCommand.prefs(.init(paused: .some("stop")))
        #expect(SeriesUndo.restoring([stopAgain], before: try seriesMe(stopped: true), after: try seriesMe()) == [stopAgain])
        // Nothing ended: Undo is the plan's.
        #expect(SeriesUndo.restoring([unmark], before: try seriesMe(), after: try seriesMe()) == [unmark])
    }

    @Test func aLanesEyeNamesTheSeriesAndItsUndoTakesBackOnlyItsOwnMark() {
        let mark = MarkPlan.laneToggle(.open(ref(2, 3)), series: "The Bear")
        #expect(mark.message == "Marked The Bear S02E03 · Just now")
        #expect(mark.undo == [.unmarkEpisodes([ref(2, 3)])])

        let takeBack = MarkPlan.laneToggle(.justMarked(ref(2, 3), now: now), series: "The Bear")
        #expect(takeBack.commands == [.unmarkEpisodes([ref(2, 3)])])
        #expect(takeBack.undo == [.markEpisodes([.init(ref: ref(2, 3), when: .restore(.init(watchedAt: Int64(now.timeIntervalSince1970 * 1000))))])])

        let run = MarkPlan.laneRun([ref(2, 1), ref(2, 2)], series: "The Bear")
        #expect(run.message == "Marked The Bear S02E01–E02 · Just now")
        #expect(run.undo == [.unmarkEpisodes([ref(2, 1), ref(2, 2)])])
    }

    // MARK: Episode toggle (#7)

    @Test func markingAnOpenEpisodeOffersTheOnesBeforeAndUndoesOnlyItself() {
        let plan = MarkPlan.toggle(.open(ref(3, 5)), title: "Children", openBefore: [ref(3, 3), ref(3, 4)], neverAskBefore: false)

        #expect(plan.commands == [.markEpisodes([.init(ref: ref(3, 5), when: .now)])])
        #expect(plan.undo == [.unmarkEpisodes([ref(3, 5)])])
        #expect(plan.message == "Marked S03E05 Children · Just now")
        #expect(plan.followUp == .beforeToo([ref(3, 3), ref(3, 4)]))
        #expect(plan.followUp?.label == "Mark the 2 before too")

        let before = MarkPlan.beforeToo([ref(3, 3), ref(3, 4)])
        #expect(before.commands == [.markEpisodes([.init(ref: ref(3, 3), when: .now), .init(ref: ref(3, 4), when: .now)])])
        #expect(before.undo == [.unmarkEpisodes([ref(3, 3), ref(3, 4)])])
        #expect(before.message == "Marked The 2 before · Just now")
    }

    @Test func markingASkippedEpisodeAsksNothingAndUndoSkipsItAgain() {
        let skipped = EpisodeState(ref: ref(3, 5), mark: .skipped)
        let plan = MarkPlan.toggle(skipped, title: nil, openBefore: [ref(3, 4)], neverAskBefore: false)

        #expect(plan.followUp == nil)
        #expect(plan.undo == [.unmarkEpisodes([ref(3, 5)]), .prefs(.init(skip: ["S03E05"]))])

        let neverAsk = MarkPlan.toggle(.open(ref(3, 5)), title: nil, openBefore: [ref(3, 4)], neverAskBefore: true)
        #expect(neverAsk.followUp == nil)
    }

    @Test func markingASpecialNeverOffersTheOnesBeforeIt() {
        // Specials have no order to catch up on: the API's scope rule leaves season 0 out too.
        let special = MarkPlan.toggle(.open(ref(0, 3)), title: nil, openBefore: [ref(0, 1), ref(0, 2)], neverAskBefore: false)

        #expect(special.followUp == nil)
        #expect(special.commands == [.markEpisodes([.init(ref: ref(0, 3), when: .now)])])
    }

    @Test func skippingAWatchedEpisodeIsUndoneByItsRecordAlone() {
        let watched = EpisodeState(ref: ref(1, 2), mark: .watched, record: .init(watchedAt: 1_700_000_000_000))
        let plan = MarkPlan.toggleSkip(watched, title: nil)

        #expect(plan.commands == [.unmarkEpisodes([ref(1, 2)]), .prefs(.init(skip: ["S01E02"]))])
        // A restored record clears the skip by itself, as on the web.
        #expect(plan.undo == [.markEpisodes([.init(ref: ref(1, 2), when: .restore(.init(watchedAt: 1_700_000_000_000)))])])

        let unskip = MarkPlan.toggleSkip(EpisodeState(ref: ref(1, 2), mark: .skipped), title: nil)
        #expect(unskip.undo == [.prefs(.init(skip: ["S01E02"]))])
    }

    @Test func aMarkOfAnAlreadyWatchedEpisodeWithItsOwnRecordChangesNothing() {
        let record = RestoreWhen(watchedAt: 1_700_000_000_000)
        let watched = EpisodeState(ref: ref(1, 1), mark: .watched, record: record)
        let undo = SeriesUndo.commands(restoring: [watched], after: [.markEpisodes([.init(ref: ref(1, 1), when: .restore(record))])])
        #expect(undo.isEmpty)
    }

    // MARK: Optimistic reducer

    @Test func aRestoreBatchKeepsEachEpisodesOwnDateInTheHistory() {
        var shown = history([(1, [item(1, 1, .open), item(1, 2, .open)])])

        SeriesMutations.apply(.markEpisodes([
            .init(ref: ref(1, 1), when: .restore(.init(watchedAt: 1_700_000_000_000))),
            .init(ref: ref(1, 2), when: .restore(.init(watchedAt: 1_780_000_000_000, dateUnknown: true))),
        ]), to: &shown)

        #expect(shown.seasons[0].episodes[0].watchedAt == 1_700_000_000_000)
        #expect(shown.seasons[0].episodes[0].mark == .watched)
        #expect(shown.seasons[0].episodes[1].mark == .undated)
        #expect(shown.seasons[0].episodes[1].watchedAt == nil)
    }

    @Test func aScopeMarkDrawsOnlyTheOpenEpisodesAndKeepsWatchedDates() {
        var shown = history([(1, [item(1, 1, .watched, at: 1_700_000_000_000), item(1, 2, .open), item(1, 3, .skipped)])])

        SeriesMutations.apply(.markScope(seasonNumber: nil, when: .unknown), to: &shown)

        #expect(shown.seasons[0].episodes[0].watchedAt == 1_700_000_000_000)
        #expect(shown.seasons[0].episodes[1].mark == .undated)
        #expect(shown.seasons[0].episodes[2].mark == .skipped)
    }
}
