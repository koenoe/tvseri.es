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

    /// The bar while a mark is out is the one its answer brings: the skipped
    /// episode keeps its place, the counts their words.
    @Test func aPendingMarkDrawsTheProgressItsAnswerBrings() throws {
        var me = try Fixture.decode(SeriesMe.self, "app/series-me/partway.json")
        let answered = try Fixture.markResult("mark-episodes").series.progress

        SeriesMutations.apply(.markNext, to: &me)

        #expect(me.progress.runs == answered.runs)
        #expect(me.progress.percent == answered.percent)
        #expect(me.progress.facts.prefix(2) == answered.facts.prefix(2))

        SeriesMutations.apply(.unmarkEpisodes([Episode.Ref(seasonNumber: 3, episodeNumber: 5)]), to: &me)
        #expect(try me.progress == Fixture.decode(SeriesMe.self, "app/series-me/partway.json").progress)
    }

    /// The server's `allWatched` and shelves count a skip as done: skipping
    /// the last open episode catches the series up, unskipping undoes it.
    @Test func aSkipThatLeavesNothingOpenCatchesUp() throws {
        var me = try Fixture.decode(SeriesMe.self, "app/series-me/partway.json")
        let open = me.progress.runs.reduce(0) { $1.state == .open ? $0 + $1.count : $0 }
        let refs = (1...open).map { Episode.Ref(seasonNumber: 4, episodeNumber: $0) }
        let shelves = LibraryPatch(watching: true, finished: false, upToDate: false, stopped: false)

        SeriesMutations.apply(.markEpisodes(refs.dropLast().map { .init(ref: $0, when: .now) }), to: &me)
        #expect(!me.allWatched)
        let skip = SeriesMarkCommand.prefs(.init(skip: [refs[open - 1].code]))
        SeriesMutations.apply(skip, to: &me)
        #expect(me.allWatched)
        let done = shelves.applying(skip, me: me)
        #expect(done.finished == true && done.watching == false && done.upToDate == nil)

        let unskip = SeriesMarkCommand.prefs(.init(unskip: [refs[open - 1].code]))
        SeriesMutations.apply(unskip, to: &me)
        #expect(!me.allWatched)
        let back = done.applying(unskip, me: me)
        #expect(back.finished == false && back.watching == true && back.upToDate == false)
    }

    /// A season still airing: what hasn't aired stays drawn as such, and
    /// stays in the total.
    @Test func aPendingMarkKeepsTheUnairedTail() throws {
        var me = try Fixture.decode(SeriesMe.self, "app/series-me/airing.json")

        SeriesMutations.apply(.markNext, to: &me)

        #expect(me.progress.runs == [
            .init(count: 1, state: .watched),
            .init(count: 40, state: .open),
            .init(count: 6, state: .unaired),
        ])
        #expect(me.progress.percent == "2%")
        #expect(me.progress.facts.first?.text == "1 of 47 watched")
    }

    /// Whatever is marked and unmarked, the bar keeps its length, its
    /// skipped and its unaired episodes.
    @Test(arguments: ["airing", "new", "partway", "stopped"])
    func pendingMarksNeverMoveTheSkippedOrUnaired(_ state: String) throws {
        var me = try Fixture.decode(SeriesMe.self, "app/series-me/\(state).json")
        func count(_ state: SeriesMe.RunState) -> Int {
            me.progress.runs.reduce(0) { $1.state == state ? $0 + $1.count : $0 }
        }
        let (skipped, unaired) = (count(.skipped), count(.unaired))
        let total = me.progress.runs.reduce(0) { $0 + $1.count }
        var generator = SeededGenerator(seed: 7)
        let ref = Episode.Ref(seasonNumber: 1, episodeNumber: 1)

        for _ in 0..<200 {
            let command: SeriesMarkCommand = switch Int.random(in: 0..<6, using: &generator) {
            case 0: .markScope(seasonNumber: nil, when: .now)
            case 1: .unmarkScope(seasonNumber: nil)
            case 2, 3: .markEpisodes((0..<Int.random(in: 1...9, using: &generator)).map { _ in .init(ref: ref, when: .now) })
            case 4: .unmarkEpisodes(Array(repeating: ref, count: Int.random(in: 1...9, using: &generator)))
            default: .markNext
            }
            SeriesMutations.apply(command, to: &me)
            #expect(count(.skipped) == skipped)
            #expect(count(.unaired) == unaired)
            #expect(count(.watched) + count(.open) == total - skipped - unaired)
            #expect(me.progress.runs.allSatisfy { $0.count > 0 })
            #expect(zip(me.progress.runs, me.progress.runs.dropFirst()).allSatisfy { $0.state != $1.state })
        }
    }

    /// One press, one answer: the season wall, the history sheet and the
    /// episode sheet draw every write the same, one after the other. An
    /// episode sheet whose season wasn't held ignored a whole-season mark,
    /// and the wall opened a watched episode the others kept.
    @Test func theThreeViewsAgreeOnEveryWrite() throws {
        let now = try #require(ISO8601DateFormatter().date(from: "2026-12-01T12:00:00Z"))
        let answered = try Fixture.decode(Season.self, "app/season/next-up.json")
        let refs = answered.line.map { Episode.Ref(seasonNumber: answered.number, episodeNumber: $0.episodeNumber) }
        let restore = try JSONDecoder().decode(RestoreWhen.self, from: Data(#"{"watchedAt":1750000000000,"source":"plex"}"#.utf8))
        var generator = SeededGenerator(seed: 11)

        for _ in 0..<15 {
            var season = answered
            var history = Self.history(of: answered)
            var episodes = refs.compactMap { answered.seededEpisode(for: $0) }
            for _ in 0..<8 {
                let some = refs.filter { _ in Bool.random(using: &generator) }
                let scope = [nil, answered.number, answered.number + 1].randomElement(using: &generator)!
                let whens: [MarkWhen] = [.now, .date(1_700_000_000_000), .unknown, .release(tzOffsetMinutes: 0), .restore(restore)]
                let scopeWhens: [ScopeMarkWhen] = [.now, .date(1_700_000_000_000), .unknown]
                let command: SeriesMarkCommand = switch Int.random(in: 0..<8, using: &generator) {
                case 0: .markEpisodes(some.map { .init(ref: $0, when: whens.randomElement(using: &generator)!) })
                case 1: .unmarkEpisodes(some)
                case 2: .markScope(seasonNumber: scope, when: scopeWhens.randomElement(using: &generator)!)
                case 3: .unmarkScope(seasonNumber: scope)
                case 4: .markNext
                case 5: .prefs(.init(skip: some.map(\.code)))
                case 6: .prefs(.init(unskip: some.map(\.code)))
                default: .stopAt(refs.randomElement(using: &generator)!)
                }
                let next = refs.randomElement(using: &generator)!
                SeriesMutations.apply(command, to: &season, nextEpisode: next, now: now)
                SeriesMutations.apply(command, to: &history, nextEpisode: next, now: now)
                for i in episodes.indices { SeriesMutations.apply(command, to: &episodes[i], nextEpisode: next, now: now) }

                // Next up is the season's own to place: open to the others.
                func plain(_ mark: EpisodeMark) -> EpisodeMark { mark == .next ? .open : mark }
                let wall = season.line.map { plain($0.mark) }
                #expect(history.seasons[0].episodes.map { plain($0.mark) } == wall, "\(command)")
                #expect(episodes.map { plain($0.mark) } == wall, "\(command)")
                #expect(episodes.map(\.record) == refs.map { season.episode(numbered: $0.episodeNumber)?.record }, "\(command)")
                #expect(history.seasons[0].watchedCount == wall.count(where: \.isWatched))
                #expect(history.seasons[0].episodes.allSatisfy { ($0.watchedAt != nil) == ($0.mark == .watched) })
            }
        }
    }

    private static func history(of season: Season) -> SeriesHistory {
        let episodes = season.line.compactMap { season.episode(numbered: $0.episodeNumber) }.map { tile in
            SeriesHistory.EpisodeItem(
                airDate: tile.airDate, airDateText: tile.airDateText, code: tile.code,
                dateUnknown: tile.mark == .undated, episodeNumber: tile.episodeNumber, mark: tile.mark,
                title: tile.title, watchedAt: tile.mark == .watched ? tile.record?.at.map { Int64($0) } : nil
            )
        }
        let group = SeriesHistory.SeasonGroup(
            airedCount: episodes.count(where: \.isAired), episodes: episodes, name: season.name,
            seasonNumber: season.number, skippedCount: 0, watchedCount: 0
        )
        return SeriesHistory(airedCount: group.airedCount, neverAskBefore: false, seasons: [group], watchedCount: 0)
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
        SeriesMutations.apply(.prefs(.init(skip: [focusCode])), to: &season)
        SeriesMutations.apply(.markScope(seasonNumber: season.number, when: .now), to: &season)
        #expect(season.episode(numbered: focusNum)?.mark == .skipped)
    }
}
