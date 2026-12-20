import Core
import Foundation
import SwiftUI

/// A series page, pushed with a zoom out of the tile that opened it. It
/// works signed out, as the website: nothing here needs a session, and the
/// viewer's parts (progress, marking) come in later slices.
struct SeriesScreen: View {
    let id: Int
    var initialSeason: Int?
    var initialEpisode: Int?

    @Environment(AppModel.self) private var model
    @State private var page: SeriesPage?
    @State private var remoteTrigger = 0

    var body: some View {
        let region = Locale.appRegion
        let activeSeries = page?.series ?? model.cached(.series(id, region: region))
        SeriesContent(
            id: id,
            region: region,
            page: page,
            cachedSeries: activeSeries,
            initialSeason: initialSeason,
            initialEpisode: initialEpisode,
            remoteTrigger: remoteTrigger
        )
        // Mounted unconditionally on the pushed screen so `[Share · ⋯]` appears
        // on frame 0 alongside Back instead of popping in after the network loads.
        .navigationTitle(activeSeries?.title ?? "")
        .toolbarTitleDisplayMode(.inline)
        .toolbar(removing: .title)
        .tabToolbar {
            SeriesToolbar(seriesID: id, series: activeSeries) {
                remoteTrigger += 1
            }
        }
        .task(id: id) {
            let resolvedPage = page ?? SeriesPage(id: id, region: region, model: model, season: initialSeason)
            if self.page == nil {
                self.page = resolvedPage
            }
            await resolvedPage.load()
        }
    }
}

/// The page once its model exists: the series, its loading ghost, or why
/// there's nothing to show. Keeps a single `SeriesBody` identity from frame 0
/// through network load so scroll geometry and hero height never jump.
private struct SeriesContent: View {
    let id: Int
    let region: String
    let page: SeriesPage?
    let cachedSeries: Series?
    var initialSeason: Int?
    var initialEpisode: Int?
    let remoteTrigger: Int

    @Environment(\.seriesGroundHint) private var groundHint
    @Environment(\.seriesBackdropHint) private var backdropHint
    @Environment(\.seriesHasAiredHint) private var hasAiredHint
    @AppStorage("promptDismissed") private var visitorDismissed = ""
    @State private var latchedPromptHint: PromptHint?
    @State private var presentation = OverlayPresenter<SeriesSheet>()
    /// Tracks the live episode ref inside an open EpisodeSheet so pose
    /// hand-offs (`.tall` ↔ `.wide` / `.closed`) keep the stepped episode.
    @State private var activeEpisodeRef: Episode.Ref?
    @State private var toast = ToastCenter()
    @State private var openedInitialEpisode = false
    #if DEBUG
    @State private var openedLaunchSheet = false
    #endif
    @State private var synopsisColumn: SynopsisColumn?
    @State private var moreButtonFrame = CGRect.zero
    @State private var upToInitialTarget: Episode.Ref?
    @State private var episodeStartWithDate = false
    @State private var seasonPopoverOpen = false
    @Namespace private var episodes
    @Environment(AppModel.self) private var model
    @Environment(\.pose) private var pose
    @Environment(\.windowSafeTop) private var windowSafeTop
    @Environment(\.kitWide) private var kitWide

    #if DEBUG
    @Environment(\.launchOptions) private var launchOptions
    #endif

    var body: some View {
        content
            .offlinePage(page?.failure == .offline && page?.series == nil && cachedSeries == nil, needing: .offlineSeries) {
                await page?.load()
            }
            .onChange(of: remoteTrigger) { _, _ in
                if page?.series != nil {
                    open(.remote)
                }
            }
            .onAppear {
                if latchedPromptHint == nil {
                    latchedPromptHint = computePromptHint()
                }
            }
            .onChange(of: id) { _, _ in
                latchedPromptHint = computePromptHint()
            }
            .onChange(of: model.phase) { _, _ in
                latchedPromptHint = computePromptHint()
            }
            // Scrolling inside an overlay never pops the page.
            .background {
                NavigationPopLock(locked: presentation.inPageTarget != nil)
                    .frame(width: 0, height: 0)
                    .allowsHitTesting(false)
                    .accessibilityHidden(true)
            }
            .duoOverlays(presentation, toast: toast, carry: { liveEpisode($0) }) { sheet in
                if let overlays { overlays.sheet(sheet) }
            } cardHeader: { sheet in
                if let overlays { overlays.cardHeader(sheet) }
            } cardBody: { sheet, maxContentHeight in
                if let overlays { overlays.cardBody(sheet, maxContentHeight: maxContentHeight) }
            } cardFill: { sheet, expanded in
                if let overlays { overlays.cardFill(sheet, expanded: expanded) }
            } panels: { panel in
                if let page, let series = page.series {
                    SeriesWidePanels(
                        page: page,
                        series: series,
                        toast: toast,
                        panel: panel,
                        remoteAnchor: moreButtonFrame,
                        upToInitialTarget: upToInitialTarget,
                        episodeStartWithDate: episodeStartWithDate,
                        onEpisodeStep: { activeEpisodeRef = $0 },
                        onOpenHistory: { open(.history(season: $0)) },
                        onClose: { presentation.close() }
                    )
                }
            }
            .environment(\.toastCenter, toast)
            // A cast row or a face's "Open person": the overlay closes, then
            // the person is pushed on this page's stack.
            .opensPeople(closed: presentation.activeTarget == nil) { presentation.close() }
            .onChange(of: presentation.activeTarget == nil) { _, closed in
                if closed {
                    upToInitialTarget = nil
                    episodeStartWithDate = false
                }
            }
            .onChange(of: model.phase) { _, _ in
                guard let page else { return }
                Task { await page.reloadForPhaseChange() }
            }
            .onChange(of: kitWide) { wasWide, isWide in
                // The season menu's popover becomes its card when the window
                // narrows, re-formed for the new width first.
                if wasWide, !isWide, seasonPopoverOpen {
                    seasonPopoverOpen = false
                    presentation.syncLayout(
                        pose: pose,
                        wide: isWide,
                        barAtFoot: pose.tabBarAtFoot(windowSafeTop: windowSafeTop),
                        carry: { liveEpisode($0) }
                    )
                    open(.season)
                }
            }
            .onChange(of: seasonPopoverOpen) { _, isOpen in
                if isOpen { presentation.close() }
            }
            .task(id: page?.series?.id) {
                guard page?.series != nil, !openedInitialEpisode,
                      let season = initialSeason, let episode = initialEpisode,
                      presentation.activeTarget == nil else { return }
                openedInitialEpisode = true
                open(.episode(Episode.Ref(seasonNumber: season, episodeNumber: episode)))
            }
            #if DEBUG
            // Debug's start: `-TVSOpenEpisode 4:1` or `-TVSOpenSheet credits`
            // opens that sheet once the series is in (UI tests, snapshots).
            // Once: the page's task runs again when a pushed page pops back.
            .task(id: page?.series?.id) {
                if page?.series != nil, !openedLaunchSheet, let start = launchOptions.openSheet,
                   presentation.activeTarget == nil {
                    openedLaunchSheet = true
                    // After the hero's first layout, as a tap would be: the
                    // synopsis sheet presents at the page's measure.
                    try? await Task.sleep(for: .milliseconds(500))
                    open(start)
                }
            }
            #endif
    }

    /// The page's overlays, once the series is in.
    private var overlays: SeriesPageOverlays? {
        guard let page, let series = page.series else { return nil }
        return SeriesPageOverlays(
            page: page,
            series: series,
            toast: toast,
            synopsisColumn: synopsisColumn,
            upToInitialTarget: upToInitialTarget,
            episodeStartWithDate: episodeStartWithDate,
            episodes: episodes,
            onEpisodeStep: { activeEpisodeRef = $0 },
            onOpenHistory: { open(.history(season: $0)) },
            onClose: { presentation.close() }
        )
    }

    /// An open episode carries the one the viewer stepped to across a pose change.
    private func liveEpisode(_ target: SeriesSheet) -> SeriesSheet {
        if case .episode = target, let live = activeEpisodeRef {
            return .episode(live)
        }
        return target
    }

    @ViewBuilder private var content: some View {
        if let failure = page?.failure, page?.series == nil, cachedSeries == nil {
            PageFailureView(failure: failure) { await page?.load() }
        } else {
            let liveSeries = page?.series ?? cachedSeries
            let loading = liveSeries == nil
            let series = liveSeries ?? .placeholder(ground: groundHint, backdrop: backdropHint, id: id)
            let resolvedMe = page?.me ?? model.seriesStore.entry(id).me ?? model.cached(.seriesMe(id, region: region))
            let locked = model.phase == .signedIn && (page?.meFailed ?? false) && resolvedMe == nil
            let episodeActions = page.map { activePage in
                EpisodeMenuActions(
                    page: activePage,
                    toast: toast,
                    locked: locked,
                    onOpenEpisode: { ref, pickDate in
                        episodeStartWithDate = pickDate
                        open(.episode(ref))
                    },
                    onOpenUpTo: { ref in
                        upToInitialTarget = ref
                        open(.upTo)
                    },
                    onOpenHistory: { season in
                        open(.history(season: season))
                    }
                )
            }
            SeriesBody(
                page: page,
                series: series,
                episodes: episodes,
                onOpenSheet: { sheet in
                    guard page?.series != nil else { return }
                    if case .upTo = sheet { upToInitialTarget = nil }
                    if case .episode = sheet { episodeStartWithDate = false }
                    open(sheet)
                },
                onMarkEpisode: toggleEpisodeTile(_:touch:),
                onPaintSeasonRun: paintSeasonRun,
                onPromptStarting: answerFirstTracking,
                onPromptFinished: finishWholeSeriesUnknown,
                onPromptNotNow: answerFirstTracking,
                onToggleWholeSeries: toggleWholeSeries,
                onToggleFavourite: toggleFavourite,
                onToggleWatchlist: toggleWatchlist,
                onMarkWholeUndated: markWholeSeriesUndated,
                episodeMenuActions: episodeActions,
                meOverride: resolvedMe,
                synopsisColumn: $synopsisColumn,
                seasonPopoverOpen: $seasonPopoverOpen,
                loading: loading,
                promptHint: latchedPromptHint ?? computePromptHint(),
                scrollDisabled: presentation.inPageTarget != nil
            )
        }
    }

    private func computePromptHint() -> PromptHint {
        let signedIn = model.phase == .signedIn
        let cachedMe = signedIn ? (page?.me ?? model.seriesStore.entry(id).me ?? model.cached(.seriesMe(id, region: region))) : nil
        let isDismissed = PromptVisibility.isDismissed(id, in: visitorDismissed)
        return PromptVisibility.initialHint(
            signedIn: signedIn,
            hasAiredHint: hasAiredHint,
            cachedMe: cachedMe,
            hasPromptLibrary: model.homeViewer.hasPromptLibrary,
            isPromptDone: model.homeViewer.isPromptDone(id),
            visitorDismissed: isDismissed
        )
    }

    private func open(_ target: SeriesSheet) {
        seasonPopoverOpen = false
        if case let .episode(ref) = target {
            activeEpisodeRef = ref
        }
        if case .remote = target, pose == .wide, kitWide, let series = page?.series {
            let measured = ToolbarAnchorLookup.frame(
                accessibilityLabel: String(localized: .moreActions(series.title))
            )
            if !measured.isEmpty {
                moreButtonFrame = measured
            }
        }
        // The bar's ⋯ closes the Remote it opened, closed and open wide.
        presentation.open(target, toggle: target == .remote && pose != .tall)
    }

    private func paintSeasonRun(_ tiles: [EpisodeTile], unmark: Bool) {
        guard let page, !tiles.isEmpty else { return }
        let refs = tiles.map(\.ref)
        let plan = MarkPlan(commands: [unmark ? .unmarkEpisodes(refs) : .markEpisodes(refs.map { .init(ref: $0, when: .now) })])
        Task { await page.press(plan, toast: toast) }
    }

    /// A wall pill or a season line segment. The gate keeps one press to
    /// one write: Next up's pill is keyed by Next up, not its episode, as
    /// the episode after slides into its place the moment this one is marked.
    private func toggleEpisodeTile(_ episode: EpisodeTile, touch: PressGate.Info?) {
        guard let page else { return }
        let followsNext = page.seasons[episode.seasonNumber]?.focus?.episode.ref == episode.ref
        let key: PressGate.Key = followsNext ? .next(series: id) : .episode(series: id, episode.ref)
        PressGate.shared.press(key, touch) {
            let openBefore = page.seasons[episode.seasonNumber]?.openEpisodes(before: episode.episodeNumber) ?? []
            let plan = MarkPlan.toggle(
                episode.state(),
                openBefore: openBefore,
                neverAskBefore: page.me?.neverAskBefore == true
            )
            return Task { _ = await page.press(plan, toast: toast) }
        }
    }

    /// The hero's eye: marks everything open, or unmarks it all when done.
    private func toggleWholeSeries() {
        PressGate.shared.press(.scope(series: id, season: nil), TouchSpot.info) {
            pressWholeSeries(when: .now, intent: .toggle)
        }
    }

    /// The eye's long press, "I don't remember when": marks only.
    private func markWholeSeriesUndated() {
        PressGate.shared.press(.scope(series: id, season: nil), nil) {
            pressWholeSeries(when: .unknown, intent: .mark)
        }
    }

    /// Matches web `answerFirstTracking(seriesId, 'finished')`: saves the answer
    /// and marks every open aired episode "I don't remember", in that order
    /// as one press, so a failed mark never takes the answer back.
    private func finishWholeSeriesUnknown() {
        pressWholeSeries(when: .unknown, intent: .mark, answering: true)
    }

    /// A whole-series press plans from the history the page holds (read with
    /// the page, kept by every write), so it moves at once. Without a
    /// history it reads one first; when that fails nothing is written (the
    /// web's `refuseUnavailable`). One runs at a time (`busyScope`). The
    /// press's task, for the gate; nil when nothing was written.
    @discardableResult
    private func pressWholeSeries(when: ScopeMarkWhen, intent: ScopeIntent, answering: Bool = false) -> Task<Void, Never>? {
        guard let page, !page.busyScope else { return nil }
        // Only a history the server answered on this visit: the device's
        // copy may predate marks made elsewhere.
        if page.historyIsFresh, let history = page.history {
            return pressWholeSeries(on: page, history: history, when: when, intent: intent, answering: answering)
        }
        return Task {
            guard page.canWrite, let history = try? await page.loadHistory(force: true) else {
                toast.show(MarkingCopy.unavailableMessage, isError: true)
                return
            }
            await pressWholeSeries(on: page, history: history, when: when, intent: intent, answering: answering)?.value
        }
    }

    private func pressWholeSeries(
        on page: SeriesPage,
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
    private func answerFirstTracking() {
        guard let page else { return }
        let plan = MarkPlan(commands: [.prefs(.init(firstTrackingAnswered: true))])
        Task { await page.press(plan, toast: toast) }
    }

    private func toggleFavourite() {
        guard let page else { return }
        runAction(.toggleFavourite(currentlyOn: page.me?.lists.favourite ?? false))
    }

    private func toggleWatchlist() {
        guard let page else { return }
        runAction(.toggleWatchlist(
            currentlyOn: page.me?.lists.watchlist ?? false,
            started: page.me?.started ?? false,
            allWatched: page.me?.allWatched == true
        ))
    }

    private func runAction(_ action: SeriesAction) {
        guard let page else { return }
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
