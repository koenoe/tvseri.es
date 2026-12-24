import Core
import SwiftUI

/// What a press on the series page writes: the hero's circles and its
/// Seen-before card, a pill on the wall, a run painted on the season line.
/// Handed down whole, so a view between never passes a press on by name.
@MainActor
struct SeriesPresses {
    let page: SeriesPage
    let toast: ToastCenter

    func paintSeasonRun(_ tiles: [EpisodeTile], unmark: Bool) {
        guard !tiles.isEmpty else { return }
        let refs = tiles.map(\.ref)
        let plan = MarkPlan(commands: [unmark ? .unmarkEpisodes(refs) : .markEpisodes(refs.map { .init(ref: $0, when: .now) })])
        Task { await page.press(plan, toast: toast) }
    }

    /// A wall pill or a season line segment. The gate keeps one press to
    /// one write: Next up's pill is keyed by Next up, not its episode, as
    /// the episode after slides into its place the moment this one is marked.
    func toggleEpisodeTile(_ episode: EpisodeTile, touch: PressGate.Info?) {
        let followsNext = page.seasons[episode.seasonNumber]?.focus?.episode.ref == episode.ref
        let key: PressGate.Key = followsNext ? .next(series: page.id) : .episode(series: page.id, episode.ref)
        PressGate.shared.press(key, touch) { toggle(episode) }
    }

    /// Mark, Unmark, and Mark from skipped; a menu's key calls it past the
    /// gate, as the menu is gone after one press.
    @discardableResult
    func toggle(_ episode: EpisodeTile) -> Task<Void, Never> {
        let plan = MarkPlan.toggle(
            episode.state(),
            openBefore: page.seasons[episode.seasonNumber]?.openEpisodes(before: episode.episodeNumber) ?? [],
            neverAskBefore: page.me?.neverAskBefore == true
        )
        return Task { _ = await page.press(plan, toast: toast) }
    }

    func toggleSkip(_ episode: EpisodeTile) {
        let plan = MarkPlan.toggleSkip(episode.state())
        Task { await page.press(plan, toast: toast) }
    }

    /// The hero's eye: marks everything open, or unmarks it all when done.
    func toggleWholeSeries() {
        PressGate.shared.press(.scope(series: page.id, season: nil), TouchSpot.info) {
            pressWholeSeries(when: .now, intent: .toggle)
        }
    }

    /// The eye's long press, "I don't remember when": marks only.
    func markWholeSeriesUndated() {
        PressGate.shared.press(.scope(series: page.id, season: nil), nil) {
            pressWholeSeries(when: .unknown, intent: .mark)
        }
    }

    /// Matches web `answerFirstTracking(seriesId, 'finished')`: saves the answer
    /// and marks every open aired episode "I don't remember", in that order
    /// as one press, so a failed mark never takes the answer back.
    func finishWholeSeriesUnknown() {
        pressWholeSeries(when: .unknown, intent: .mark, answering: true)
    }

    /// A whole-series press plans from the history the page holds (read with
    /// the page, kept by every write), so it moves at once. Without a
    /// history it reads one first; when that fails nothing is written (the
    /// web's `refuseUnavailable`). One runs at a time (`busyScope`). The
    /// press's task, for the gate; nil when nothing was written.
    @discardableResult
    private func pressWholeSeries(when: ScopeMarkWhen, intent: ScopeIntent, answering: Bool = false) -> Task<Void, Never>? {
        guard !page.busyScope else { return nil }
        // Only a history the server answered on this visit: the device's
        // copy may predate marks made elsewhere.
        if page.historyIsFresh, let history = page.history {
            return pressWholeSeries(history: history, when: when, intent: intent, answering: answering)
        }
        return Task {
            guard page.canWrite, let history = try? await page.loadHistory(force: true) else {
                toast.show(MarkingCopy.unavailableMessage, isError: true)
                return
            }
            await pressWholeSeries(history: history, when: when, intent: intent, answering: answering)?.value
        }
    }

    private func pressWholeSeries(
        history: SeriesHistory,
        when: ScopeMarkWhen,
        intent: ScopeIntent,
        answering: Bool
    ) -> Task<Void, Never>? {
        let answer: [SeriesMarkCommand] = answering ? [.prefs(.init(firstTrackingAnswered: true))] : []
        switch history.scopePlan(season: nil, when: when, intent: intent) {
        case let .run(plan):
            let press = MarkPlan(
                inputs: answer.map { SeriesMarkInput($0) } + plan.inputs,
                refs: plan.refs,
                followUp: plan.followUp
            )
            // Started at once: the press takes `busyScope` before another tap can plan.
            return Task.immediate { _ = await page.press(press, toast: toast) }
        case let .blocked(message):
            if answering { answerFirstTracking() }
            toast.show(message)
        case .nothing:
            if answering { answerFirstTracking() }
        }
        return nil
    }

    /// The first-tracking prompt's "Starting" and "Not now": saved quietly.
    func answerFirstTracking() {
        let plan = MarkPlan(commands: [.prefs(.init(firstTrackingAnswered: true))])
        Task { await page.press(plan, toast: toast) }
    }

    func toggleFavourite() {
        runAction(.toggleFavourite(currentlyOn: page.me?.lists.favourite ?? false))
    }

    func toggleWatchlist() {
        runAction(.toggleWatchlist(
            currentlyOn: page.me?.lists.watchlist ?? false,
            started: page.me?.started ?? false,
            allWatched: page.me?.allWatched == true
        ))
    }

    private func runAction(_ action: SeriesAction) {
        switch action.plan() {
        case let .blocked(message):
            toast.show(message)
        case let .run(plan):
            Task { await page.press(plan, toast: toast) }
        case .nothing:
            break
        }
    }
}
