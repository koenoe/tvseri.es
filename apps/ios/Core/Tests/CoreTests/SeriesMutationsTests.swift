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

        // Removing from the watchlist is still allowed when started, quietly on the hero.
        guard case let .run(plan) = SeriesAction.toggleWatchlist(currentlyOn: true, started: true).plan() else {
            Issue.record("Expected .run when removing from watchlist")
            return
        }
        #expect(plan.commands == [.setInList(list: .watchlist, value: false)])
        #expect(plan.quiet)
    }

    @Test func stopSnoozeWaitAndNextSendTheWebsPrefs() {
        guard case let .run(next) = SeriesAction.markNext.plan() else { Issue.record("markNext"); return }
        #expect(next.commands == [.markNext])

        let waitKey = SeriesMe.Remote.WaitKey(
            disabled: false,
            finaleDate: "2026-08-01",
            label: "Wait to binge",
            latched: false,
            meta: "Finale Aug 1",
            seasonNumber: 4
        )
        guard case let .run(wait) = SeriesAction.toggleWaitToBinge(wait: waitKey).plan() else { Issue.record("wait"); return }
        #expect(wait.commands == [.prefs(.init(waitSeason: .some(4)))])

        guard case let .run(snooze) = SeriesAction.toggleSnooze(latched: false).plan() else { Issue.record("snooze"); return }
        #expect(snooze.commands == [.prefs(.init(paused: .some("snooze")))])

        guard case let .run(stop) = SeriesAction.toggleStop(latched: false).plan() else { Issue.record("stop"); return }
        #expect(stop.commands == [.prefs(.init(paused: .some("stop")))])

        guard case let .run(again) = SeriesAction.toggleStop(latched: true).plan() else { Issue.record("again"); return }
        #expect(again.commands == [.prefs(.init(paused: .some("keep")))])
        #expect(!again.quiet, "the server answers no toast for Watching again")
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
        // No rating known from the season: the web's unrated words, never a
        // bare grey star (kept when the episode's own read fails).
        #expect(seeded?.rating == Episode.Rating(rated: false, text: "No rating"))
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
