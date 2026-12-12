import Core
import SwiftUI

/// What the editor's presses write, through the series page's store.
extension WatchHistorySheet {
    /// The states of `refs` as the sheet shows them.
    private func prior(_ refs: [Episode.Ref]) -> [EpisodeState] {
        history?.states(of: refs) ?? []
    }

    /// Runs a press on some chips, keeping them busy until it lands.
    @discardableResult
    private func pressChips(_ refs: [Episode.Ref], plan: MarkPlan) -> Task<Void, Never> {
        let codes = Set(refs.map(\.code))
        busyCodes.formUnion(codes)
        hapticTick += 1
        return Task {
            defer { busyCodes.subtract(codes) }
            await page.press(plan, toast: toast)
        }
    }

    /// Runs a press on a whole season or the series, the scope buttons busy until it lands.
    private func pressScope(_ outcome: MarkPlanOutcome) -> Task<Void, Never>? {
        switch outcome {
        case let .run(plan):
            guard !page.busyScope else { return nil }
            hapticTick += 1
            return Task.immediate { _ = await page.press(plan, toast: toast) }
        case let .blocked(message):
            toast.show(message)
        case .nothing:
            break
        }
        return nil
    }

    func handlePaintCommit(_ commit: ChipPaintCommit, season: Int) {
        switch commit {
        case let .paint(refs, direction, _):
            let command: SeriesMarkCommand = direction == .mark
                ? .markEpisodes(refs.map { .init(ref: $0, when: .now) })
                : .unmarkEpisodes(refs)
            pressChips(refs, plan: MarkPlan(commands: [command]))
        case let .dateRun(refs, rangeText):
            withAnimation(.snappy(duration: 0.25)) {
                inlineDate = .episodeRun(season: season, refs: refs, rangeText: rangeText)
            }
        }
    }

    func applyRunDate(refs: [Episode.Ref], pick: DatePick) {
        pressChips(refs, plan: .date(refs, when: pick.when, choice: pick.choice))
    }

    func applyScopeDate(season: Int?, history: SeriesHistory, pick: DatePick) {
        guard let plan = history.scopeDatePlan(season: season, pick: pick) else { return }
        pressChips(Array(plan.refs), plan: plan)
    }

    func skipRefs(_ refs: [Episode.Ref]) {
        guard !refs.isEmpty else { return }
        let codes = refs.map(\.code)
        let watched = prior(refs).filter { $0.mark.isWatched }.map(\.ref)
        let unmark: [SeriesMarkCommand] = watched.isEmpty ? [] : [.unmarkEpisodes(watched)]
        pressChips(refs, plan: MarkPlan(commands: unmark + [.prefs(.init(skip: codes))]))
    }

    func unskipRefs(_ refs: [Episode.Ref]) {
        guard !refs.isEmpty else { return }
        pressChips(refs, plan: MarkPlan(commands: [.prefs(.init(unskip: refs.map(\.code)))]))
    }

    func unmarkRefs(_ refs: [Episode.Ref]) {
        guard !refs.isEmpty else { return }
        pressChips(refs, plan: MarkPlan(commands: [.unmarkEpisodes(refs)]))
    }

    func handleChipTap(_ episode: SeriesHistory.EpisodeItem, season: Int) {
        selectedBySeason[season] = episode.code
        switch mode {
        case .mark:
            inlineDate = nil
            toggleWatch(episode, season: season)
        case .upTo:
            inlineDate = nil
            if season == 0 {
                // Specials sit outside "Up to here" (web `useSeasonSection.ts`): tap toggles.
                toggleWatch(episode, season: season)
            } else {
                let target = UpToTarget(ref: Episode.Ref(seasonNumber: season, episodeNumber: episode.episodeNumber))
                if asSheet {
                    navUpToTarget = target
                } else {
                    inlineUpToTarget = target
                }
            }
        case .date:
            withAnimation(.snappy(duration: 0.25)) {
                let target = InlineDateTarget.episode(season: season, code: episode.code)
                inlineDate = inlineDate == target ? nil : target
            }
        }
    }

    /// The shared episode toggle; "Before too" is asked in the season card
    /// (`beforeAskCard`), not in the toast.
    func toggleWatch(_ episode: SeriesHistory.EpisodeItem, season: Int) {
        let state = episode.state(season: season)
        let ref = state.ref
        let toggle = MarkPlan.toggle(state)
        if episode.isWatched {
            beforeAskTarget = nil
        } else if episode.mark != .skipped,
                  let currentHistory = history,
                  !currentHistory.neverAskBefore,
                  !currentHistory.openEpisodes(before: ref).isEmpty {
            beforeAskTarget = ref
        }
        // Through the press gate: a double-tap toggles the chip once.
        PressGate.shared.press(.episode(series: page.id, ref), TouchSpot.info) {
            pressChips([ref], plan: toggle)
        }
    }

    func applyEpisodeDate(_ episode: SeriesHistory.EpisodeItem, season: Int, pick: DatePick) {
        let ref = Episode.Ref(seasonNumber: season, episodeNumber: episode.episodeNumber)
        pressChips([ref], plan: .date([ref], when: pick.when, choice: pick.choice))
    }

    func toggleSkip(_ episode: SeriesHistory.EpisodeItem, season: Int) {
        pressChips([Episode.Ref(seasonNumber: season, episodeNumber: episode.episodeNumber)], plan: .toggleSkip(episode.state(season: season)))
    }

    func runMarkScope(season: Int?, when: ScopeMarkWhen) {
        guard let history else { return }
        PressGate.shared.press(.scope(series: page.id, season: season), TouchSpot.info) {
            pressScope(history.scopePlan(season: season, when: when, intent: .mark))
        }
    }

    func runUnmarkScope(season: Int?) {
        guard let history else { return }
        _ = pressScope(history.scopePlan(season: season, intent: .unmark))
    }

    func loadHistory(force: Bool = false) async {
        failed = false
        do {
            _ = try await page.loadHistory(force: force)
        } catch {
            failed = page.history == nil
        }
    }

    func markBeforeEpisodes(_ refs: [Episode.Ref], when: MarkWhen) {
        pressChips(refs, plan: MarkPlan(commands: [.markEpisodes(refs.map { .init(ref: $0, when: when) })], via: .beforeToo))
    }
}
