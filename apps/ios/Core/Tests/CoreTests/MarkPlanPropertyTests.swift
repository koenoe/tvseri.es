@testable import Core
import Foundation
import Testing

/// A press's writes over generated histories: every mix of watched, open,
/// skipped, undated and unaired episodes in up to four seasons and the
/// specials, for every scope and intent.
struct MarkPlanPropertyTests {
    /// ecbb545c6: a confirmed "Unmark all" on a partly watched series marked
    /// everything instead (it went through the toggle, which marks while
    /// anything is open). A scope press does what its intent names: Unmark
    /// only unmarks, and only what is watched; Mark only marks, and only
    /// what is open; the eye marks what is open, or unmarks it all when
    /// nothing is. A whole-series press never touches the specials, and
    /// nothing marks a skipped or unaired episode.
    @Test func aScopePressDoesWhatItsIntentNames() {
        var random = SeededGenerator(seed: 0xEC_BB54_5C6)
        for run in 0..<400 {
            let history = Self.history(&random)
            let scopes: [Int?] = [nil] + history.seasons.map(\.seasonNumber)
            for scope in scopes {
                let states = history.seasons
                    .filter { group in scope.map { group.seasonNumber == $0 } ?? (group.seasonNumber > 0) }
                    .flatMap { group in group.episodes.map { $0.state(season: group.seasonNumber) } }
                let open = Set(states.filter { $0.mark.isOpen }.map(\.ref))
                let watched = Set(states.filter { $0.mark.isWatched }.map(\.ref))
                for intent in [ScopeIntent.toggle, .mark, .unmark] {
                    let label = "run \(run) scope \(String(describing: scope)) \(intent)"
                    let outcome = history.scopePlan(season: scope, intent: intent)
                    guard case let .run(plan) = outcome else {
                        // Nothing to do is right only when there's nothing of the intent's kind.
                        switch intent {
                        case .unmark: #expect(watched.isEmpty, "\(label): Unmark did nothing with \(watched.count) watched")
                        case .mark: #expect(open.isEmpty, "\(label): Mark did nothing with \(open.count) open")
                        case .toggle: #expect(open.isEmpty && watched.isEmpty, "\(label): the eye did nothing")
                        }
                        continue
                    }
                    let marks = plan.commands.contains { if case .markScope = $0 { true } else { false } }
                    let unmarks = plan.commands.contains { if case .unmarkScope = $0 { true } else { false } }
                    switch intent {
                    case .unmark:
                        #expect(unmarks && !marks, "\(label): Unmark wrote \(plan.commands)")
                        #expect(plan.refs == watched, "\(label): Unmark names \(plan.refs.count), \(watched.count) watched")
                    case .mark:
                        #expect(marks && !unmarks, "\(label): Mark wrote \(plan.commands)")
                        #expect(plan.refs == open, "\(label): Mark names \(plan.refs.count), \(open.count) open")
                    case .toggle:
                        if open.isEmpty {
                            #expect(unmarks && !marks && plan.refs == watched, "\(label): the eye with nothing open wrote \(plan.commands)")
                        } else {
                            #expect(marks && !unmarks && plan.refs == open, "\(label): the eye with \(open.count) open wrote \(plan.commands)")
                        }
                    }
                    if scope == nil {
                        #expect(!plan.refs.contains { $0.seasonNumber == 0 }, "\(label): a whole-series press named a special")
                    }
                }
            }
        }
    }

    /// e909b2d80: marking a special offered "Mark the N before too". One
    /// episode's toggle unmarks a watched one and nothing else; it marks any
    /// other, and offers the ones before only for a regular season's open
    /// episode, with some open before it, for a member who didn't say never
    /// to ask.
    @Test func anEpisodesToggleOffersTheOnesBeforeOnlyWhereThereIsAnOrder() {
        var random = SeededGenerator(seed: 0xE9_09B2_D80)
        let marks: [EpisodeMark] = [.next, .open, .skipped, .undated, .watched]
        for _ in 0..<2000 {
            let ref = Episode.Ref(seasonNumber: Int.random(in: 0...3, using: &random), episodeNumber: Int.random(in: 1...12, using: &random))
            let episode = EpisodeState(ref: ref, mark: random.pick(marks))
            let before = (0..<Int.random(in: 0...4, using: &random)).map { Episode.Ref(seasonNumber: ref.seasonNumber, episodeNumber: $0 + 1) }
            let neverAsk = random.pick([true, false])
            let plan = MarkPlan.toggle(episode, openBefore: before, neverAskBefore: neverAsk)
            let label = "\(ref.code) \(episode.mark) before \(before.count) neverAsk \(neverAsk)"
            if episode.mark.isWatched {
                #expect(plan.commands == [.unmarkEpisodes([ref])], "\(label): \(plan.commands)")
                #expect(plan.followUp == nil, "\(label): unmarking offered \(String(describing: plan.followUp))")
                continue
            }
            #expect(plan.commands == [.markEpisodes([.init(ref: ref, when: .now)])], "\(label): \(plan.commands)")
            let shouldAsk = ref.seasonNumber > 0 && episode.mark != .skipped && !neverAsk && !before.isEmpty
            #expect((plan.followUp != nil) == shouldAsk, "\(label): offered \(String(describing: plan.followUp))")
            if case let .beforeToo(refs)? = plan.followUp {
                #expect(refs == before, "\(label): offers \(refs.count), \(before.count) open before")
            }
        }
    }

    /// A history of one to four regular seasons, sometimes with specials,
    /// each episode drawn from every mark the server sends.
    private static func history(_ random: inout SeededGenerator) -> SeriesHistory {
        let marks: [EpisodeMark] = [.next, .open, .open, .skipped, .unaired, .undated, .watched, .watched]
        var numbers = Array(1...Int.random(in: 1...4, using: &random))
        if random.pick([true, false]) { numbers.insert(0, at: 0) }
        let seasons = numbers.map { season in
            let episodes = (1...Int.random(in: 1...8, using: &random)).map { number in
                let mark = random.pick(marks)
                return SeriesHistory.EpisodeItem(
                    airDate: "2024-01-01",
                    airDateText: "Jan 1",
                    code: Episode.Ref(seasonNumber: season, episodeNumber: number).code,
                    dateUnknown: false,
                    episodeNumber: number,
                    mark: mark,
                    title: "Episode \(number)",
                    watchedAt: mark == .watched ? 1_704_110_400_000 : nil
                )
            }
            return SeriesHistory.SeasonGroup(
                airedCount: episodes.filter { $0.mark.isAired }.count,
                episodes: episodes,
                name: season == 0 ? "Specials" : "Season \(season)",
                seasonNumber: season,
                skippedCount: episodes.filter { $0.mark == .skipped }.count,
                watchedCount: episodes.filter { $0.mark.isWatched }.count
            )
        }
        return SeriesHistory(
            airedCount: seasons.reduce(0) { $0 + $1.airedCount },
            neverAskBefore: random.pick([true, false]),
            seasons: seasons,
            watchedCount: seasons.reduce(0) { $0 + $1.watchedCount }
        )
    }
}
