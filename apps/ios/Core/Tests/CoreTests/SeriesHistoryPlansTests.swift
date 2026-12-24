@testable import Core
import Foundation
import Testing

struct SeriesHistoryPlansTests {
    private func sampleHistory() -> SeriesHistory {
        SeriesHistory(
            airedCount: 7,
            neverAskBefore: false,
            seasons: [
                SeriesHistory.SeasonGroup(
                    airedCount: 3,
                    episodes: [
                        .init(airDate: "2024-01-01", airDateText: "Jan 1", code: "S01E01", dateUnknown: false, episodeNumber: 1, mark: .watched, source: nil, title: "Pilot", watchedAt: 1_704_110_400_000),
                        .init(airDate: "2024-01-08", airDateText: "Jan 8", code: "S01E02", dateUnknown: false, episodeNumber: 2, mark: .skipped, source: nil, title: "Skip Me", watchedAt: nil),
                        .init(airDate: "2024-01-15", airDateText: "Jan 15", code: "S01E03", dateUnknown: false, episodeNumber: 3, mark: .open, source: nil, title: "Third", watchedAt: nil),
                    ],
                    name: "Season 1",
                    seasonNumber: 1,
                    skippedCount: 1,
                    watchedCount: 1
                ),
                SeriesHistory.SeasonGroup(
                    airedCount: 4,
                    episodes: [
                        .init(airDate: "2025-01-01", airDateText: "Jan 1", code: "S02E01", dateUnknown: false, episodeNumber: 1, mark: .open, source: nil, title: "Return", watchedAt: nil),
                        .init(airDate: "2025-01-08", airDateText: "Jan 8", code: "S02E02", dateUnknown: false, episodeNumber: 2, mark: .open, source: nil, title: "Middle", watchedAt: nil),
                        .init(airDate: "2025-01-15", airDateText: "Jan 15", code: "S02E03", dateUnknown: true, episodeNumber: 3, mark: .undated, source: nil, title: "Later Watched", watchedAt: nil),
                        .init(airDate: "2025-01-22", airDateText: "Jan 22", code: "S02E04", dateUnknown: false, episodeNumber: 4, mark: .watched, source: nil, title: "Finale", watchedAt: 1_737_547_200_000),
                        .init(airDate: "2027-01-01", airDateText: "Jan 1, 2027", code: "S02E05", dateUnknown: false, episodeNumber: 5, mark: .unaired, source: nil, title: "Future", watchedAt: nil),
                    ],
                    name: "Season 2",
                    seasonNumber: 2,
                    skippedCount: 0,
                    watchedCount: 2
                ),
            ],
            watchedCount: 3
        )
    }

    /// With one episode left open the whole series' date panel read "One date
    /// for all 1 open episodes".
    @Test func aDatePanelForOneEpisodeAsksAboutThatEpisode() {
        let history = sampleHistory()
        let one = [Episode.Ref(seasonNumber: 1, episodeNumber: 3)]
        #expect(history.dateQuestion(of: one, in: "Severance", noun: "open episodes")
            == DateQuestion(title: "When did you watch E03?", subtitle: "S01E03 · Third · Not watched yet"))
        let open = history.openEpisodes(inSeason: nil)
        #expect(open.count == 3)
        #expect(history.dateQuestion(of: open, in: "Severance", noun: "open episodes")
            == DateQuestion(title: "When did you watch Severance?", subtitle: "One date for all 3 open episodes"))
    }

    /// "I'm up to…" wrote "Dated today, 02:05" at 14:05 where the region's
    /// clock has 12 hours.
    @Test func justNowGivesTheTwentyFourHourClock() {
        let afternoon = Date(timeIntervalSince1970: 14 * 3600 + 5 * 60)
        #expect(UpToWhen.now.detail(at: afternoon, timeZone: .gmt) == "Dated today, 14:05 · counts in Stats")
    }

    @Test func upToPlanMarksEarlierOpenEpisodesSkipsSkippedAndUnmarksLaterInSameSeason() {
        let history = sampleHistory()
        let target = Episode.Ref(seasonNumber: 2, episodeNumber: 2)
        let plan = history.upToPlan(target: target)

        // S01E01 watched (ignored), S01E02 skipped (ignored), S01E03 open (mark),
        // S02E01 open (mark), S02E02 open (mark).
        #expect(plan.mark == [
            Episode.Ref(seasonNumber: 1, episodeNumber: 3),
            Episode.Ref(seasonNumber: 2, episodeNumber: 1),
            Episode.Ref(seasonNumber: 2, episodeNumber: 2),
        ])
        // Later watched episodes in Season 2 are unmarked; unaired S02E05 ignored.
        #expect(plan.unmark == [
            Episode.Ref(seasonNumber: 2, episodeNumber: 3),
            Episode.Ref(seasonNumber: 2, episodeNumber: 4),
        ])
        #expect(plan.hintLine(in: history) == "Up to S02E02 Middle · marks 3 (S01E03–S02E02) · unmarks 2 (S02E03–S02E04)")
        let go = plan.actionState(when: .unknown)
        #expect(go.label == "Mark 3 episodes · I don’t remember when")
        #expect(!go.disabled)
    }

    @Test func upToSaveMarksFirstThenUnmarksAndNamesThePress() throws {
        let history = sampleHistory()
        let target = Episode.Ref(seasonNumber: 2, episodeNumber: 2)
        let press = try #require(history.upToPress(target: target, when: .unknown))
        let s1e3 = Episode.Ref(seasonNumber: 1, episodeNumber: 3)
        let s2e1 = Episode.Ref(seasonNumber: 2, episodeNumber: 1)
        let s2e3 = Episode.Ref(seasonNumber: 2, episodeNumber: 3)
        let s2e4 = Episode.Ref(seasonNumber: 2, episodeNumber: 4)

        #expect(press.commands == [
            .markEpisodes([s1e3, s2e1, target].map { .init(ref: $0, when: .unknown) }),
            .unmarkEpisodes([s2e3, s2e4]),
        ])
        // The server words the whole press from the mark's button.
        #expect(press.inputs.map(\.via) == [.markUpTo(target, when: .unknown), nil])
        #expect(history.upToPress(target: nil, when: .now) == nil)
    }

    @Test func openEpisodesBeforeAndInSeasonExcludeWatchedSkippedAndUnaired() {
        let history = sampleHistory()
        #expect(history.openEpisodes(inSeason: 1) == [Episode.Ref(seasonNumber: 1, episodeNumber: 3)])
        #expect(history.openEpisodes(inSeason: nil) == [
            Episode.Ref(seasonNumber: 1, episodeNumber: 3),
            Episode.Ref(seasonNumber: 2, episodeNumber: 1),
            Episode.Ref(seasonNumber: 2, episodeNumber: 2),
        ])
        #expect(history.openEpisodes(before: Episode.Ref(seasonNumber: 2, episodeNumber: 2)) == [
            Episode.Ref(seasonNumber: 2, episodeNumber: 1),
        ])
        #expect(history.openEpisodes(before: Episode.Ref(seasonNumber: 0, episodeNumber: 2)).isEmpty)
    }

    @Test func scopeDatePlanDatesAllAiredForSeasonAndOpenForWholeSeries() throws {
        let history = sampleHistory()
        let release = MarkWhen.release(tzOffsetMinutes: 0)

        // Dating a season re-dates every aired episode not skipped, watched ones too,
        // and the toast names the season.
        let season = try #require(history.scopeDatePlan(season: 2, pick: DatePick(release, .release)))
        #expect(season.commands == [.markEpisodes([
            .init(ref: Episode.Ref(seasonNumber: 2, episodeNumber: 1), when: release),
            .init(ref: Episode.Ref(seasonNumber: 2, episodeNumber: 2), when: release),
            .init(ref: Episode.Ref(seasonNumber: 2, episodeNumber: 3), when: release),
            .init(ref: Episode.Ref(seasonNumber: 2, episodeNumber: 4), when: release),
        ])])
        #expect(season.inputs.first?.via == .markEpisodes(when: .release, seasonNumber: 2))

        // The whole series dates only what is open.
        let whole = try #require(history.scopeDatePlan(season: nil, pick: .unknown))
        let open = [
            Episode.Ref(seasonNumber: 1, episodeNumber: 3),
            Episode.Ref(seasonNumber: 2, episodeNumber: 1),
            Episode.Ref(seasonNumber: 2, episodeNumber: 2),
        ]
        #expect(whole.commands == [.markEpisodes(open.map { .init(ref: $0, when: .unknown) })])
        #expect(whole.inputs.first?.via == .markEpisodes(when: .unknown, wholeSeries: true))
    }

    @Test func chipPaintPlanMatchesPreviewAndCommitInAllModes() {
        let season1 = sampleHistory().seasons[0]
        let season2 = sampleHistory().seasons[1]

        // Up-to mode paints from index 0 to target and skips .skipped episodes.
        let upTo = season1.paintPlan(mode: .upTo, from: 2, to: 2, direction: .mark)
        #expect(upTo?.span == 0...2)
        #expect(upTo?.todo == [Episode.Ref(seasonNumber: 1, episodeNumber: 3)])
        #expect(upTo?.previewText == "Mark E01–E03 · 1 episode · up to here")

        // Unmark run in mark mode targets only watched episodes in span.
        let unmark = season2.paintPlan(mode: .mark, from: 1, to: 4, direction: .unmark)
        #expect(unmark?.direction == .unmark)
        #expect(unmark?.todo == [
            Episode.Ref(seasonNumber: 2, episodeNumber: 3),
            Episode.Ref(seasonNumber: 2, episodeNumber: 4),
        ])
        #expect(unmark?.previewText == "Unmark E02–E04 · 2 episodes")

        // Date mode collects all aired episodes in span for dating.
        let datePlan = season2.paintPlan(mode: .date, from: 0, to: 2, direction: .mark)
        #expect(datePlan?.dateRefs.count == 3)
        #expect(datePlan?.rangeText == "S02E01–S02E03")
        #expect(datePlan?.previewText == "Date E01–E03 · 3 episodes")
    }

    @Test func episodeStatusLineAndActiveDateChoiceMatchState() {
        let cal = WatchDateCalendar.mondayCalendar(timeZone: TimeZone(secondsFromGMT: 0)!)
        let now = cal.date(from: DateComponents(year: 2026, month: 6, day: 10, hour: 15))!
        let yesterday = cal.date(byAdding: .day, value: -1, to: now)!

        let watchedToday = SeriesHistory.EpisodeItem(
            airDate: "2026-06-01", airDateText: "Jun 1", code: "S01E01",
            dateUnknown: false, episodeNumber: 1, mark: .watched,
            source: nil, title: "One", watchedAt: WatchDateCalendar.timestampMs(for: now)
        )
        #expect(watchedToday.activeDateChoice(now: now, calendar: cal) == .now)

        let watchedYesterday = SeriesHistory.EpisodeItem(
            airDate: "2026-06-01", airDateText: "Jun 1", code: "S01E02",
            dateUnknown: false, episodeNumber: 2, mark: .watched,
            source: nil, title: "Two", watchedAt: WatchDateCalendar.timestampMs(for: yesterday)
        )
        #expect(watchedYesterday.activeDateChoice(now: now, calendar: cal) == .yesterday)

        let undated = SeriesHistory.EpisodeItem(
            airDate: "2026-06-01", airDateText: "Jun 1", code: "S01E03",
            dateUnknown: true, episodeNumber: 3, mark: .undated,
            source: nil, title: "Three", watchedAt: nil
        )
        #expect(undated.activeDateChoice(now: now, calendar: cal) == .unknown)
        #expect(undated.statusLine(now: now) == "Watched · don’t remember when")

        let watchedWeekend = SeriesHistory.EpisodeItem(
            airDate: "2026-06-01", airDateText: "Jun 1", code: "S01E05",
            dateUnknown: false, episodeNumber: 5, mark: .watched,
            source: nil, title: "Five",
            watchedAt: WatchDateCalendar.timestampMs(for: WatchDateCalendar.lastWeekend(before: now, calendar: cal))
        )
        #expect(watchedWeekend.activeDateChoice(now: now, calendar: cal) == .weekend)

        let watchedOnRelease = SeriesHistory.EpisodeItem(
            airDate: "2026-06-01", airDateText: "Jun 1", code: "S01E06",
            dateUnknown: false, episodeNumber: 6, mark: .watched,
            source: nil, title: "Six",
            watchedAt: WatchDateCalendar.timestampMs(for: RelativeDate.parseDay("2026-06-01")!)
        )
        #expect(watchedOnRelease.activeDateChoice(now: now, calendar: cal) == .release)

        let unaired = SeriesHistory.EpisodeItem(
            airDate: "2027-01-01", airDateText: "Jan 1, 2027", code: "S01E04",
            dateUnknown: false, episodeNumber: 4, mark: .unaired,
            source: nil, title: "Four", watchedAt: nil
        )
        #expect(unaired.statusLine(now: now) == "Airs Jan 1, 2027")
        #expect(unaired.activeDateChoice(now: now, calendar: cal) == nil)
    }

    /// An air day stays the same day in the zones west of UTC, where its
    /// UTC midnight is still the evening before.
    @Test(arguments: ["GMT", "America/Los_Angeles", "Pacific/Honolulu"])
    func theReleaseDayIsTheSameDayWestOfUTC(_ zone: String) throws {
        let cal = WatchDateCalendar.mondayCalendar(timeZone: try #require(TimeZone(identifier: zone)))
        let day = try #require(cal.date(from: DateComponents(year: 2026, month: 6, day: 1, hour: 21)))
        let now = try #require(cal.date(from: DateComponents(year: 2026, month: 7, day: 1, hour: 12)))
        let watched = SeriesHistory.EpisodeItem(
            airDate: "2026-06-01", airDateText: "Jun 1", code: "S01E06",
            dateUnknown: false, episodeNumber: 6, mark: .watched,
            source: nil, title: "Six", watchedAt: WatchDateCalendar.timestampMs(for: day)
        )
        #expect(watched.activeDateChoice(now: now, calendar: cal) == .release)
        #expect(RelativeDate.parseDay("2026-02-30") == nil)
    }

    @Test func watchDateCalendarComputesLastWeekendAndMondayGrid() {
        let cal = WatchDateCalendar.mondayCalendar(timeZone: TimeZone(secondsFromGMT: 0)!)

        // Wednesday 2026-06-10 -> previous Saturday is 2026-06-06.
        let wed = cal.date(from: DateComponents(year: 2026, month: 6, day: 10, hour: 12))!
        let satFromWed = WatchDateCalendar.lastWeekend(before: wed, calendar: cal)
        #expect(cal.component(.day, from: satFromWed) == 6)

        // Saturday 2026-06-13 -> strictly previous Saturday is 2026-06-06 (7 days back).
        let sat = cal.date(from: DateComponents(year: 2026, month: 6, day: 13, hour: 12))!
        let satFromSat = WatchDateCalendar.lastWeekend(before: sat, calendar: cal)
        #expect(cal.component(.day, from: satFromSat) == 6)

        // Sunday 2026-06-14 -> previous completed weekend Saturday is 2026-06-06 (8 days back, NOT yesterday).
        let sun = cal.date(from: DateComponents(year: 2026, month: 6, day: 14, hour: 12))!
        let satFromSun = WatchDateCalendar.lastWeekend(before: sun, calendar: cal)
        #expect(cal.component(.day, from: satFromSun) == 6)

        // Morning clamp: picking today at 08:00 must not write 21:00 future timestamp.
        let morning = cal.date(from: DateComponents(year: 2026, month: 6, day: 10, hour: 8))!
        let clampedMs = WatchDateCalendar.eveningTimestampMs(for: morning, now: morning, calendar: cal)
        #expect(clampedMs <= WatchDateCalendar.timestampMs(for: morning))

        // June 2026 starts on Monday -> 0 leading blanks, 30 days.
        let juneStart = WatchDateCalendar.monthStart(for: wed, calendar: cal)
        let juneDays = WatchDateCalendar.monthGridDays(for: juneStart, calendar: cal)
        #expect(juneDays.count == 30)
        #expect(juneDays.first != nil)

        // Evening timestamp lands at 21:00:00 in the given calendar when later than now.
        let eveningMs = WatchDateCalendar.eveningTimestampMs(for: wed, now: cal.date(from: DateComponents(year: 2026, month: 6, day: 11))!, calendar: cal)
        let eveningDate = Date(timeIntervalSince1970: Double(eveningMs) / 1000)
        #expect(cal.component(.hour, from: eveningDate) == 21)
        #expect(cal.component(.minute, from: eveningDate) == 0)
    }

    @Test func historyScopeMarkAndUnmarkPreserveSkippedEpisodes() {
        var history = sampleHistory()
        SeriesMutations.apply(.markScope(seasonNumber: 1, when: .now), to: &history)
        #expect(history.seasons[0].episodes[1].mark == .skipped)
        #expect(history.seasons[0].skippedCount == 1)

        SeriesMutations.apply(.unmarkScope(seasonNumber: 1), to: &history)
        #expect(history.seasons[0].episodes[1].mark == .skipped)
        #expect(history.seasons[0].skippedCount == 1)
    }
}
