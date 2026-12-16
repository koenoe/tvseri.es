@testable import Core
import Foundation
import Testing

/// The welcome card's answers as the marking path writes them, undated
/// (the web's `lib/welcome/answers.ts` `writeFor`).
struct WelcomeAnswerTests {
    private static func episode(_ season: Int, _ number: Int, _ mark: EpisodeMark) -> SeriesHistory.EpisodeItem {
        .init(
            airDate: "2024-01-01", airDateText: "Jan 1", code: String(format: "S%02dE%02d", season, number),
            dateUnknown: mark == .undated, episodeNumber: number, mark: mark, source: nil, title: "E\(number)",
            watchedAt: mark == .watched ? 1_704_110_400_000 : nil
        )
    }

    /// Two aired seasons of three, a third with one aired and one to come,
    /// and specials; `watched` marks episodes by ref.
    private static func history(watched: Set<Episode.Ref> = []) -> SeriesHistory {
        func group(_ season: Int, _ marks: [EpisodeMark]) -> SeriesHistory.SeasonGroup {
            let episodes = marks.enumerated().map { index, mark in
                let ref = Episode.Ref(seasonNumber: season, episodeNumber: index + 1)
                return episode(season, index + 1, watched.contains(ref) ? .undated : mark)
            }
            return .init(
                airedCount: marks.count(where: { $0 != .unaired }), episodes: episodes, name: "Season \(season)",
                seasonNumber: season, skippedCount: 0, watchedCount: episodes.count(where: \.isWatched)
            )
        }
        return SeriesHistory(
            airedCount: 7,
            neverAskBefore: true,
            seasons: [group(0, [.open]), group(1, [.open, .open, .open]), group(2, [.open, .open, .open]), group(3, [.open, .unaired])],
            watchedCount: watched.count
        )
    }

    private static func ref(_ season: Int, _ episode: Int) -> Episode.Ref {
        Episode.Ref(seasonNumber: season, episodeNumber: episode)
    }

    @Test func justStartedMarksTheFirstAiredEpisodeAloneUndated() throws {
        let plan = try #require(Self.history().welcomePlan(.started, watchlisted: false))
        #expect(plan.commands == [.markEpisodes([.init(ref: Self.ref(1, 1), when: .unknown)])])
    }

    /// The welcome offers no date, so its toast names none: the press asks
    /// the server to leave the date words out (the web's `omitWhen`).
    @Test func anUpToAnswerAsksForAToastWithoutADate() throws {
        let plan = try #require(Self.history().welcomePlan(.upTo(Self.ref(2, 2)), watchlisted: false))
        #expect(plan.inputs.first?.via == .markUpTo(Self.ref(2, 2), when: .unknown, omitWhen: true))
        let posted = try JSONSerialization.jsonObject(with: JSONEncoder().encode(plan.inputs.first?.via)) as? [String: Any]
        #expect(posted?["omitWhen"] as? Bool == true)
        // the series page's own press keeps its date words
        let page = try JSONSerialization.jsonObject(with: JSONEncoder().encode(MarkVia.markUpTo(Self.ref(2, 2), when: .now))) as? [String: Any]
        #expect(page?["omitWhen"] == nil)
    }

    @Test func imUpToMarksItAndEverythingBeforeItUndated() throws {
        let plan = try #require(Self.history().welcomePlan(.upTo(Self.ref(2, 2)), watchlisted: false))
        #expect(plan.commands == [.markEpisodes([1, 2, 3].map { .init(ref: Self.ref(1, $0), when: .unknown) } + [1, 2].map { .init(ref: Self.ref(2, $0), when: .unknown) })])
    }

    @Test func seenItAllMarksTheWholeSeriesUndated() throws {
        let plan = try #require(Self.history().welcomePlan(.seenAll, watchlisted: false))
        #expect(plan.commands == [.markScope(seasonNumber: nil, when: .unknown)])
    }

    @Test func aSeasonStopMarksToItsEndAndTheLastSeasonIsAllOfIt() throws {
        let history = Self.history()
        #expect(history.seasonsToOffer == [1, 2, 3])
        let first = try #require(history.welcomePlan(.season(1), watchlisted: false))
        #expect(first.commands == [.markEpisodes([1, 2, 3].map { .init(ref: Self.ref(1, $0), when: .unknown) })])
        let last = try #require(history.welcomePlan(.season(3), watchlisted: false))
        #expect(last.commands == [.markScope(seasonNumber: nil, when: .unknown)])
    }

    @Test func removeUnmarksWhatIsWatchedElseLeavesTheWatchlist() throws {
        let watched = Self.history(watched: [Self.ref(1, 1)])
        let unmark = try #require(watched.welcomePlan(.remove, watchlisted: true))
        #expect(unmark.commands == [.unmarkScope(seasonNumber: nil)])
        let listed = try #require(Self.history().welcomePlan(.remove, watchlisted: true))
        #expect(listed.commands == [.setInList(list: .watchlist, value: false)])
        #expect(Self.history().welcomePlan(.remove, watchlisted: false) == nil)
    }

    @Test func watchlistAddsOnlyWhenNotOnIt() throws {
        let add = try #require(Self.history().welcomePlan(.watchlist, watchlisted: false))
        #expect(add.commands == [.setInList(list: .watchlist, value: true)])
        #expect(Self.history().welcomePlan(.watchlist, watchlisted: true) == nil)
    }

    @Test func nothingAiredOffersNoStartAndNoSeasons() {
        let none = SeriesHistory(airedCount: 0, neverAskBefore: true, seasons: [], watchedCount: 0)
        #expect(none.welcomePlan(.started, watchlisted: false) == nil)
        #expect(none.seasonsToOffer.isEmpty)
    }
}
