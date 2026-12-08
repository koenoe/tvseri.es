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
    @Environment(\.pose) private var pose
    @Environment(\.seriesGroundHint) private var groundHint
    @Environment(\.seriesBackdropHint) private var backdropHint
    @State private var page: SeriesPage?
    @State private var remoteTrigger = 0
    @Namespace private var placeholderEpisodes

    var body: some View {
        let region = Locale.current.region?.identifier ?? "US"
        let activeSeries = page?.series ?? model.stored(.series(id, region: region))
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
        .toolbar {
            SeriesToolbar(seriesID: id, series: activeSeries) {
                remoteTrigger += 1
            }
        }
        .task(id: id) {
            let resolvedPage = page ?? SeriesPage(id: id, region: region, model: model)
            if self.page == nil {
                self.page = resolvedPage
            }
            await resolvedPage.load()
            if let season = initialSeason {
                await resolvedPage.select(season: season)
            }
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
    /// Native `.sheet` presentation state — explicit `@State` (never a computed
    /// binding flipping during a pose rotation) so UIKit presentations never
    /// wedge when folding or rotating between open wide and portrait.
    @State private var presentedSheet: SeriesSheet?
    /// In-page panel state (`SeriesInspector`: right-pane open wide, or
    /// bar-clearing bottom card closed).
    @State private var presentedPanel: SeriesInspector.Panel?
    /// Tracks the live episode ref inside an open EpisodeSheet so pose
    /// hand-offs (`.tall` ↔ `.wide` / `.closed`) keep the stepped episode.
    @State private var activeEpisodeRef: Episode.Ref?
    /// Deferred `SeriesInspector` presentation fired via `.sheet(..., onDismiss:)`
    /// (with a fallback timer if UIKit drops `onDismiss` during rotation)
    /// when folding/rotating from Held Tall to Open Wide / Closed.
    @State private var pendingPanelAfterSheetDismiss: SeriesInspector.Panel?
    /// Deferred `.sheet` presentation when switching sheets in Held Tall
    /// (e.g. Remote or Episode -> Watch History) after the first sheet dismisses.
    @State private var pendingSheetAfterDismiss: SeriesSheet?
    @State private var toast = ToastCenter()
    @State private var openedInitialEpisode = false
    @State private var synopsisColumn: SynopsisColumn?
    @State private var moreButtonFrame = CGRect.zero
    @State private var upToInitialTarget: Episode.Ref?
    @State private var episodeStartWithDate = false
    @State private var poseHandoffTask: Task<Void, Never>?
    @State private var panelTransitionTask: Task<Void, Never>?
    @Namespace private var episodes
    @Environment(AppModel.self) private var model
    @Environment(\.pose) private var pose
    @Environment(\.kitWide) private var kitWide

    #if DEBUG
    @Environment(\.launchOptions) private var launchOptions
    #endif

    var body: some View {
        content
            .onChange(of: remoteTrigger) { _, _ in
                if page?.series != nil {
                    open(.remote)
                }
            }
            .onChange(of: model.lastMutation) { _, mutation in
                if let mutation {
                    page?.syncExternalMutation(mutation)
                }
            }
            .onChange(of: page?.me?.askFirstTracking) { _, ask in
                if model.phase == .signedIn, ask == false {
                    model.homeViewer.markPromptAnswered(id)
                }
            }
            .sheet(item: $presentedSheet, onDismiss: {
                scheduleSheetDismissed()
            }) { sheet in
                sheetContent(sheet)
            }
            .overlay {
                if let page, let series = page.series {
                    SeriesInspector(
                        page: page,
                        series: series,
                        toast: toast,
                        panel: presentedPanel,
                        remoteAnchor: moreButtonFrame,
                        upToInitialTarget: upToInitialTarget,
                        episodeStartWithDate: episodeStartWithDate,
                        onEpisodeStep: { activeEpisodeRef = $0 },
                        onOpenHistory: { season in
                            open(.history(season: season))
                        }
                    ) {
                        let closingRemote = kitWide && presentedPanel == .remote
                        let animation: Animation = closingRemote
                            ? .spring(response: 0.25, dampingFraction: 0.88)
                            : .snappy(duration: 0.25)
                        withAnimation(animation) {
                            presentedPanel = nil
                            upToInitialTarget = nil
                            episodeStartWithDate = false
                        }
                    }
                }
            }
            .environment(\.toastCenter, toast)
            .overlay {
                if presentedSheet == nil && !(presentedPanel?.isFullModal ?? false) {
                    ToastOverlay(center: toast)
                }
            }
            .onChange(of: model.phase) { _, _ in
                guard let page else { return }
                Task { await page.reloadForPhaseChange() }
            }
            // Hand off open overlays/sheets cleanly across Duo pose changes:
            // - `.tall` → `.wide`/`.closed`: swap UIKit `.sheet` (which stays
            //   narrow `.page` width open wide) into the full-width/bar-clearing
            //   `SeriesInspector` overlay without losing the current episode.
            // - `.wide`/`.closed` → `.tall`: close the panel immediately and
            //   re-present as a native `.sheet` once rotation settles.
            .onChange(of: pose) { _, next in
                handlePoseChange(to: next)
            }
            .onDisappear {
                poseHandoffTask?.cancel()
                poseHandoffTask = nil
                panelTransitionTask?.cancel()
                panelTransitionTask = nil
            }
            .task(id: page?.series?.id) {
                guard page?.series != nil, !openedInitialEpisode,
                      let season = initialSeason, let episode = initialEpisode,
                      presentedSheet == nil else { return }
                openedInitialEpisode = true
                open(.episode(Episode.Ref(seasonNumber: season, episodeNumber: episode)))
            }
            #if DEBUG
            // Debug's start: `-TVSOpenEpisode 4:1` or `-TVSOpenSheet credits`
            // opens that sheet once the series is in (UI tests, snapshots).
            .task(id: page?.series?.id) {
                if page?.series != nil, let start = launchOptions.openSheet,
                   presentedSheet == nil, presentedPanel == nil {
                    // After the hero's first layout, as a tap would be: the
                    // synopsis sheet presents at the page's measure.
                    try? await Task.sleep(for: .milliseconds(500))
                    open(start)
                }
            }
            #endif
    }

    @ViewBuilder private var content: some View {
        if let failure = page?.failure, page?.series == nil, cachedSeries == nil {
            SeriesFailure(failure: failure) {
                if let page { Task { await page.load() } }
            }
        } else {
            let liveSeries = page?.series ?? cachedSeries
            let loading = liveSeries == nil
            let series = liveSeries ?? .placeholder(ground: groundHint, backdrop: backdropHint, id: id)
            let resolvedMe = page?.me ?? model.liveSeriesMe[id] ?? model.stored(.seriesMe(id, region: region))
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
                onMarkEpisode: toggleEpisodeTile,
                onPaintSeasonRun: paintSeasonRun,
                onPromptStarting: {
                    runMark(.prefs(.init(firstTrackingAnswered: true)), message: nil)
                },
                onPromptFinished: finishWholeSeriesUnknown,
                onPromptNotNow: {
                    runMark(.prefs(.init(firstTrackingAnswered: true)), message: nil)
                },
                onToggleWholeSeries: toggleWholeSeries,
                onToggleFavourite: toggleFavourite,
                onToggleWatchlist: toggleWatchlist,
                onMarkWholeUndated: markWholeSeriesUndated,
                episodeMenuActions: episodeActions,
                meOverride: resolvedMe,
                synopsisColumn: $synopsisColumn,
                loading: loading,
                scrollDisabled: presentedPanel != nil
            )
        }
    }

    private func open(_ target: SeriesSheet) {
        poseHandoffTask?.cancel()
        poseHandoffTask = nil
        panelTransitionTask?.cancel()
        panelTransitionTask = nil
        pendingPanelAfterSheetDismiss = nil
        pendingSheetAfterDismiss = nil

        switch target {
        case .credits:
            if pose != .tall || kitWide {
                presentedSheet = nil
                withAnimation(.snappy(duration: 0.28)) { presentedPanel = .credits }
            } else {
                presentedPanel = nil
                presentedSheet = .credits
            }
        case .storyline:
            if pose != .tall || kitWide {
                presentedSheet = nil
                withAnimation(.snappy(duration: 0.28)) { presentedPanel = .storyline }
            } else {
                presentedPanel = nil
                presentedSheet = .storyline
            }
        case .circle:
            if pose != .tall || kitWide {
                presentedSheet = nil
                withAnimation(.snappy(duration: 0.28)) { presentedPanel = .circle }
            } else {
                presentedPanel = nil
                presentedSheet = .circle
            }
        case let .history(season):
            if pose == .tall {
                presentedPanel = nil
                if presentedSheet != nil {
                    pendingSheetAfterDismiss = .history(season: season)
                    presentedSheet = nil
                    poseHandoffTask = Task { @MainActor in
                        try? await Task.sleep(for: .milliseconds(450))
                        guard !Task.isCancelled else { return }
                        promotePendingAfterSheetDismiss()
                    }
                } else {
                    presentedSheet = .history(season: season)
                }
            } else {
                presentedSheet = nil
                let animation: Animation = kitWide
                    ? .spring(response: 0.30, dampingFraction: 0.86)
                    : .snappy(duration: 0.28)
                if presentedPanel != nil {
                    withAnimation(.snappy(duration: 0.2)) {
                        presentedPanel = nil
                        upToInitialTarget = nil
                        episodeStartWithDate = false
                    }
                    panelTransitionTask = Task { @MainActor in
                        try? await Task.sleep(for: .milliseconds(150))
                        guard !Task.isCancelled, pose != .tall else { return }
                        withAnimation(animation) {
                            presentedPanel = .history(season: season)
                        }
                    }
                } else {
                    withAnimation(animation) { presentedPanel = .history(season: season) }
                }
            }
        case .upTo:
            if pose != .tall || kitWide {
                presentedSheet = nil
                withAnimation(.snappy(duration: 0.28)) { presentedPanel = .upTo }
            } else {
                presentedPanel = nil
                presentedSheet = .upTo
            }
        case .season:
            if pose != .tall && !kitWide {
                presentedSheet = nil
                withAnimation(.snappy(duration: 0.28)) { presentedPanel = .season }
            } else if pose == .tall {
                presentedPanel = nil
                presentedSheet = .season
            }
        case .remote:
            if pose != .tall || kitWide {
                presentedSheet = nil
                if kitWide, let series = page?.series {
                    let measured = ToolbarAnchorLookup.frame(
                        accessibilityLabel: String(localized: .moreActions(series.title))
                    )
                    if !measured.isEmpty {
                        moreButtonFrame = measured
                    }
                }
                let next: SeriesInspector.Panel? = presentedPanel == .remote ? nil : .remote
                let spring: Animation = next == nil
                    ? .spring(response: 0.25, dampingFraction: 0.88)
                    : .spring(response: 0.34, dampingFraction: 0.80)
                withAnimation(spring) { presentedPanel = next }
            } else {
                presentedPanel = nil
                presentedSheet = .remote
            }
        case let .episode(ref):
            activeEpisodeRef = ref
            if pose != .tall || kitWide {
                presentedSheet = nil
                let animation: Animation = kitWide
                    ? .spring(response: 0.30, dampingFraction: 0.86)
                    : .snappy(duration: 0.28)
                withAnimation(animation) { presentedPanel = .episode(ref) }
            } else {
                presentedPanel = nil
                presentedSheet = target
            }
        }
    }

    private func panelEquivalent(of sheet: SeriesSheet) -> SeriesInspector.Panel {
        switch sheet {
        case let .episode(ref): .episode(activeEpisodeRef ?? ref)
        case .credits: .credits
        case .storyline: .storyline
        case .circle: .circle
        case .upTo: .upTo
        case .season: .season
        case .remote: .remote
        case let .history(season): .history(season: season)
        }
    }

    private func scheduleSheetDismissed() {
        poseHandoffTask?.cancel()
        poseHandoffTask = Task { @MainActor in
            // Allow `@Environment(\.pose)` and UIKit rotation/dismissal to settle
            // so `pose` is never read mid-transition inside `onDismiss`.
            try? await Task.sleep(for: .milliseconds(60))
            guard !Task.isCancelled else { return }
            promotePendingAfterSheetDismiss()
        }
    }

    private func promotePendingAfterSheetDismiss() {
        poseHandoffTask?.cancel()
        poseHandoffTask = nil

        if let pendingPanel = pendingPanelAfterSheetDismiss {
            pendingPanelAfterSheetDismiss = nil
            pendingSheetAfterDismiss = nil
            if pose != .tall, presentedPanel == nil {
                if case .season = pendingPanel, kitWide { return }
                let animation: Animation = kitWide && pendingPanel.isFullModal
                    ? .spring(response: 0.30, dampingFraction: 0.86)
                    : .snappy(duration: 0.25)
                withAnimation(animation) {
                    presentedPanel = pendingPanel
                }
            }
            return
        }

        if let pendingSheet = pendingSheetAfterDismiss {
            pendingSheetAfterDismiss = nil
            if pose == .tall, presentedSheet == nil, presentedPanel == nil {
                presentedSheet = pendingSheet
            } else if pose != .tall, presentedPanel == nil {
                let panel = panelEquivalent(of: pendingSheet)
                if case .season = panel, kitWide { return }
                withAnimation(.snappy(duration: 0.25)) {
                    presentedPanel = panel
                }
            }
        }
    }

    private func handlePoseChange(to next: Pose) {
        poseHandoffTask?.cancel()
        poseHandoffTask = nil
        panelTransitionTask?.cancel()
        panelTransitionTask = nil

        if next == .tall {
            pendingPanelAfterSheetDismiss = nil
            pendingSheetAfterDismiss = nil
            guard let panel = presentedPanel else { return }
            presentedPanel = nil
            let target: SeriesSheet = switch panel {
            case let .episode(ref): .episode(activeEpisodeRef ?? ref)
            case .credits: .credits
            case .storyline: .storyline
            case .circle: .circle
            case .upTo: .upTo
            case .season: .season
            case .remote: .remote
            case let .history(season): .history(season: season)
            }
            poseHandoffTask = Task { @MainActor in
                try? await Task.sleep(for: .milliseconds(380))
                guard !Task.isCancelled, pose == .tall, presentedSheet == nil, presentedPanel == nil else { return }
                presentedSheet = target
            }
            return
        }

        if let sheet = presentedSheet ?? pendingSheetAfterDismiss {
            let target = panelEquivalent(of: sheet)
            // Prefer UIKit `.sheet` dismissal (`onDismiss`), with a fallback timer
            // in case UIKit drops `onDismiss` during an orientation/pose transition.
            pendingPanelAfterSheetDismiss = (target == .season && kitWide) ? nil : target
            pendingSheetAfterDismiss = nil
            presentedSheet = nil
            if pendingPanelAfterSheetDismiss != nil {
                poseHandoffTask = Task { @MainActor in
                    try? await Task.sleep(for: .milliseconds(420))
                    guard !Task.isCancelled, pose != .tall else { return }
                    promotePendingAfterSheetDismiss()
                }
            }
        } else if kitWide, presentedPanel == .season {
            presentedPanel = nil
        }
    }

    @ViewBuilder private func sheetContent(_ sheet: SeriesSheet) -> some View {
        if let page, let series = page.series {
            switch sheet {
            case let .episode(ref):
                EpisodeSheet(
                    series: series,
                    start: ref,
                    startWithDatePicker: episodeStartWithDate,
                    page: page,
                    toast: toast,
                    onStep: { activeEpisodeRef = $0 },
                    onOpenHistory: { open(.history(season: $0)) }
                )
                .navigationTransition(.zoom(sourceID: SeriesSheet.episode(ref), in: episodes))
            case .credits:
                CreditsSheet(series: series) { presentedSheet = nil }
            case .storyline:
                SynopsisSheet(series: series, column: synopsisColumn) { presentedSheet = nil }
            case .circle:
                if let me = page.me {
                    CircleSheet(series: series, me: me) { presentedSheet = nil }
                }
            case .remote:
                RemoteSheet(
                    series: series,
                    page: page,
                    toast: toast,
                    onOpenHistory: { open(.history(season: nil)) }
                )
            case .upTo:
                UpToSheet(
                    page: page,
                    series: series,
                    initialTarget: upToInitialTarget,
                    toast: toast
                ) {
                    upToInitialTarget = nil
                    presentedSheet = nil
                }
            case .season:
                SeasonSheet(
                    page: page,
                    series: series,
                    selected: page.selectedSeason ?? 1,
                    onSelect: { number in
                        guard number != page.selectedSeason else { return }
                        Task { await page.select(season: number) }
                    }
                ) {
                    presentedSheet = nil
                }
            case let .history(season):
                WatchHistorySheet(
                    page: page,
                    series: series,
                    initialSeason: season,
                    toast: toast,
                    asSheet: true
                ) {
                    presentedSheet = nil
                }
            }
        }
    }

    private func paintSeasonRun(_ tiles: [EpisodeTile], unmark: Bool) {
        guard let page, !tiles.isEmpty else { return }
        let refs = tiles.map(\.ref)
        let what = MarkingCopy.episodeRun(refs)
        Task {
            do {
                if unmark {
                    let restore = tiles.map { SeriesMarkCommand.EpisodeMarkItem(ref: $0.ref, when: $0.previousWhen) }
                    _ = try await page.apply(.unmarkEpisodes(refs))
                    toast.show(MarkingCopy.unmarkedRunMessage(refs), undoLabel: "Undo") {
                        _ = try? await page.apply(.markEpisodes(restore))
                    }
                } else {
                    let items = refs.map { SeriesMarkCommand.EpisodeMarkItem(ref: $0, when: .now) }
                    _ = try await page.apply(.markEpisodes(items))
                    toast.show(MarkingCopy.markedMessage(what: what, when: "Just now"), undoLabel: "Undo") {
                        _ = try? await page.apply(.unmarkEpisodes(refs))
                    }
                }
            } catch {
                toast.show(MarkingCopy.errorMessage)
            }
        }
    }

    private func toggleEpisodeTile(_ episode: EpisodeTile) {
        guard let page else { return }
        let wasWatched = episode.mark.isWatched
        let priorWhen = episode.previousWhen
        let what = MarkingCopy.episodeLabel(episode.ref, title: episode.title)
        let earlier: [Episode.Ref] = if !wasWatched,
                                        page.me?.neverAskBefore != true,
                                        let season = page.seasons[episode.seasonNumber] {
            season.openEpisodes(before: episode.episodeNumber)
        } else {
            []
        }
        Task {
            do {
                if wasWatched {
                    _ = try await page.apply(.unmarkEpisodes([episode.ref]))
                    toast.show(MarkingCopy.unmarkedMessage(what), undoLabel: "Undo") {
                        _ = try? await page.apply(.markEpisodes([.init(ref: episode.ref, when: priorWhen)]))
                    }
                } else {
                    _ = try await page.apply(.markEpisodes([.init(ref: episode.ref, when: .now)]))
                    let message = MarkingCopy.markedMessage(what: what, when: "Just now")
                    if !earlier.isEmpty {
                        let count = earlier.count
                        toast.show(
                            message,
                            undoLabel: "Undo",
                            undo: {
                                _ = try? await page.apply(.unmarkEpisodes([episode.ref]))
                            },
                            extraLabel: MarkingCopy.beforeTooLabel(count: count),
                            extra: {
                                let items = earlier.map { SeriesMarkCommand.EpisodeMarkItem(ref: $0, when: .now) }
                                do {
                                    _ = try await page.apply(.markEpisodes(items))
                                    toast.show(
                                        MarkingCopy.markedMessage(what: MarkingCopy.beforeWhat(count: count), when: "Just now"),
                                        undoLabel: "Undo"
                                    ) {
                                        _ = try? await page.apply(.unmarkEpisodes(earlier))
                                    }
                                } catch {
                                    toast.show(MarkingCopy.errorMessage)
                                }
                            }
                        )
                    } else {
                        toast.show(message, undoLabel: "Undo") {
                            _ = try? await page.apply(.unmarkEpisodes([episode.ref]))
                        }
                    }
                }
            } catch {
                toast.show(MarkingCopy.errorMessage)
            }
        }
    }

    private func toggleWholeSeries() {
        guard let page else { return }
        let allSkipped = page.history?.allAiredSkipped == true
            || (page.me.map { $0.airedCount > 0 && $0.watchedCount == 0 && $0.progress.runs.allSatisfy { $0.state == .skipped || $0.state == .unaired } } ?? false)
        runAction(
            .toggleWholeSeries(
                allWatched: page.me?.allWatched == true,
                title: page.series?.title ?? MarkingCopy.wholeShow,
                allSkipped: allSkipped
            ),
            failureMessage: MarkingCopy.errorMessage
        )
    }

    private func markWholeSeriesUndated() {
        guard let page else { return }
        Task {
            do {
                _ = try await page.apply(.markScope(seasonNumber: nil, when: .unknown))
                toast.show(
                    MarkingCopy.markedMessage(what: MarkingCopy.wholeShow, when: "Don’t remember"),
                    undoLabel: "Undo",
                    undo: {
                        _ = try? await page.apply(.unmarkScope(seasonNumber: nil))
                    },
                    extraLabel: MarkingCopy.useReleaseDates,
                    extra: {
                        await applyWholeSeriesReleaseDates()
                    }
                )
            } catch {
                toast.show(MarkingCopy.errorMessage)
            }
        }
    }

    /// Matches web `answerFirstTracking(seriesId, 'finished')`: marks every aired
    /// episode `"I don't remember"` (`.unknown`) and dismisses the prompt card.
    private func finishWholeSeriesUnknown() {
        guard let page else { return }
        Task {
            do {
                _ = try await page.apply(.prefs(.init(firstTrackingAnswered: true)))
                _ = try await page.apply(.markScope(seasonNumber: nil, when: .unknown))
                toast.show(
                    MarkingCopy.markedMessage(what: MarkingCopy.wholeShow, when: "Don’t remember"),
                    undoLabel: "Undo",
                    undo: {
                        _ = try? await page.apply(.unmarkScope(seasonNumber: nil))
                    },
                    extraLabel: MarkingCopy.useReleaseDates,
                    extra: {
                        await applyWholeSeriesReleaseDates()
                    }
                )
            } catch {
                toast.show(MarkingCopy.errorMessage)
            }
        }
    }

    private func applyWholeSeriesReleaseDates() async {
        guard let page, let history = try? await page.loadHistory() else {
            toast.show(MarkingCopy.errorMessage)
            return
        }
        let items = history.seasons.flatMap { group in
            group.episodes.compactMap { ep -> SeriesMarkCommand.EpisodeMarkItem? in
                guard ep.isAired, ep.mark != .skipped else { return nil }
                return .init(
                    ref: Episode.Ref(seasonNumber: group.seasonNumber, episodeNumber: ep.episodeNumber),
                    when: .localRelease()
                )
            }
        }
        guard !items.isEmpty else { return }
        do {
            _ = try await page.apply(.markEpisodes(items))
            toast.show(MarkingCopy.markedMessage(what: MarkingCopy.wholeShow, when: "Release dates"))
        } catch {
            toast.show(MarkingCopy.errorMessage)
        }
    }

    private func toggleFavourite() {
        guard let page else { return }
        runAction(
            .toggleFavourite(currentlyOn: page.me?.lists.favourite ?? false),
            failureMessage: "Couldn't update favourites"
        )
    }

    private func toggleWatchlist() {
        guard let page else { return }
        runAction(
            .toggleWatchlist(
                currentlyOn: page.me?.lists.watchlist ?? false,
                started: page.me?.started ?? false,
                allWatched: page.me?.allWatched == true
            ),
            failureMessage: "Couldn't update watchlist"
        )
    }

    private func runAction(_ action: SeriesAction, failureMessage: String) {
        guard let page else { return }
        switch action.plan() {
        case let .blocked(message):
            toast.show(message)
        case let .run(command, message, undo):
            Task {
                do {
                    _ = try await page.apply(command)
                    if let message {
                        if let undo {
                            toast.show(message, undoLabel: "Undo") {
                                _ = try? await page.apply(undo)
                            }
                        } else {
                            toast.show(message)
                        }
                    }
                } catch {
                    toast.show(failureMessage)
                }
            }
        }
    }

    private func runMark(_ command: SeriesMarkCommand, message: String?) {
        guard let page else { return }
        Task {
            do {
                _ = try await page.apply(command)
                if let message {
                    toast.show(message)
                }
            } catch {
                toast.show("Couldn't save — try again")
            }
        }
    }
}

extension SeriesPage {
    /// Runs a compound sequence of mutations sequentially (used by multi-step
    /// Undo actions such as unskip-and-restore or restoring multi-run dates).
    func applyAll(_ commands: [SeriesMarkCommand]) async throws(LoadError) -> SeriesMe? {
        var latest: SeriesMe?
        for command in commands {
            latest = try await apply(command)
        }
        return latest
    }
}
