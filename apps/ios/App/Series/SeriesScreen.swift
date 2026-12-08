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
    @Environment(\.seriesHasAiredHint) private var hasAiredHint
    @AppStorage("promptDismissed") private var visitorDismissed = ""
    @State private var latchedPromptHint: PromptHint?
    @State private var presentation = DuoPresentationCoordinator<SeriesSheet>(
        surface: { target, pose, wide in
            Self.surface(for: target, pose: pose, wide: wide)
        },
        asyncTransition: { updates in
            withAnimation(.snappy(duration: 0.25), updates)
        }
    )

    private static func surface(for target: SeriesSheet, pose: Pose, wide: Bool) -> DuoPresentationSurface? {
        switch pose {
        case .tall: .sheet
        case .closed: .card
        case .wide:
            if target == .season, wide { nil } else { wide ? .panel : .card }
        }
    }
    /// Tracks the live episode ref inside an open EpisodeSheet so pose
    /// hand-offs (`.tall` ↔ `.wide` / `.closed`) keep the stepped episode.
    @State private var activeEpisodeRef: Episode.Ref?
    @State private var toast = ToastCenter()
    @State private var openedInitialEpisode = false
    @State private var synopsisColumn: SynopsisColumn?
    @State private var moreButtonFrame = CGRect.zero
    @State private var upToInitialTarget: Episode.Ref?
    @State private var episodeStartWithDate = false
    @State private var seasonPopoverOpen = false
    @Namespace private var episodes
    @Environment(AppModel.self) private var model
    @Environment(\.pose) private var pose
    @Environment(\.kitWide) private var kitWide
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    #if DEBUG
    @Environment(\.launchOptions) private var launchOptions
    #endif

    var body: some View {
        @Bindable var presentation = presentation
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
            .sheet(item: $presentation.sheetTarget, onDismiss: {
                presentation.onSheetDismissed()
            }) { sheet in
                sheetContent(sheet)
            }
            .overlay {
                if let page, let series = page.series {
                    SeriesInspector(
                        page: page,
                        series: series,
                        toast: toast,
                        panel: presentation.inPageTarget,
                        remoteAnchor: moreButtonFrame,
                        upToInitialTarget: upToInitialTarget,
                        episodeStartWithDate: episodeStartWithDate,
                        onEpisodeStep: { activeEpisodeRef = $0 },
                        onOpenHistory: { season in
                            open(.history(season: season))
                        }
                    ) {
                        let closingRemote = kitWide && presentation.panelTarget == .remote
                        let animation: Animation? = if reduceMotion {
                            nil
                        } else if closingRemote {
                            .spring(response: 0.25, dampingFraction: 0.88)
                        } else {
                            .snappy(duration: 0.25)
                        }
                        withAnimation(animation) {
                            presentation.close()
                            upToInitialTarget = nil
                            episodeStartWithDate = false
                        }
                    }
                }
            }
            .environment(\.toastCenter, toast)
            .overlay {
                let showsFullModal = presentation.inPageTarget?.isFullModal ?? false
                if presentation.sheetTarget == nil && !showsFullModal {
                    ToastOverlay(center: toast)
                }
            }
            .onChange(of: model.phase) { _, _ in
                guard let page else { return }
                Task { await page.reloadForPhaseChange() }
            }
            .onAppear { syncPresentationLayout() }
            // Hand off open overlays/sheets cleanly across Duo pose changes.
            .onChange(of: pose) { _, _ in syncPresentationLayout() }
            .onChange(of: kitWide) { wasWide, isWide in
                if wasWide, !isWide, seasonPopoverOpen {
                    seasonPopoverOpen = false
                    open(.season)
                }
                syncPresentationLayout()
            }
            .onChange(of: seasonPopoverOpen) { _, isOpen in
                if isOpen, presentation.activeTarget != nil {
                    withAnimation(reduceMotion ? .none : .snappy(duration: 0.22)) {
                        presentation.close()
                    }
                }
            }
            .onDisappear {
                presentation.cancelTasks()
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
            .task(id: page?.series?.id) {
                if page?.series != nil, let start = launchOptions.openSheet,
                   presentation.activeTarget == nil {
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
                seasonPopoverOpen: $seasonPopoverOpen,
                loading: loading,
                promptHint: latchedPromptHint ?? computePromptHint(),
                scrollDisabled: presentation.inPageTarget != nil
            )
        }
    }

    private func computePromptHint() -> PromptHint {
        let signedIn = model.phase == .signedIn
        let cachedMe = signedIn ? (page?.me ?? model.liveSeriesMe[id] ?? model.stored(.seriesMe(id, region: region))) : nil
        let isDismissed = visitorDismissed.split(separator: ",").contains { Int($0) == id }
        return PromptVisibility.initialHint(
            signedIn: signedIn,
            hasAiredHint: hasAiredHint,
            cachedMe: cachedMe,
            hasPromptLibrary: model.homeViewer.hasPromptLibrary,
            isPromptDone: model.homeViewer.isPromptDone(id),
            visitorDismissed: isDismissed
        )
    }

    private func syncPresentationLayout() {
        withAnimation(reduceMotion ? .none : .snappy(duration: 0.25)) {
            presentation.syncLayout(pose: pose, wide: kitWide) { target in
                if case .episode = target, let live = activeEpisodeRef {
                    return .episode(live)
                }
                return target
            }
        }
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
        if case .history = target, pose != .tall, presentation.inPageTarget != nil {
            withAnimation(reduceMotion ? .none : .snappy(duration: 0.2)) {
                upToInitialTarget = nil
                episodeStartWithDate = false
                presentation.open(target, dismissFirst: true)
            }
            return
        }

        let closingRemote = target == .remote && kitWide && presentation.activeTarget == .remote
        let animation: Animation? = if reduceMotion {
            nil
        } else if target == .remote, pose != .tall, kitWide {
            closingRemote
                ? .spring(response: 0.25, dampingFraction: 0.88)
                : .spring(response: 0.34, dampingFraction: 0.80)
        } else if target.isFullModal, pose != .tall, kitWide {
            .spring(response: 0.30, dampingFraction: 0.86)
        } else {
            .snappy(duration: 0.28)
        }

        withAnimation(animation) {
            presentation.open(
                target,
                toggleIfActive: target == .remote && pose != .tall,
                dismissFirst: false
            )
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
                CreditsSheet(series: series) { presentation.close() }
            case .storyline:
                SynopsisSheet(series: series, column: synopsisColumn) { presentation.close() }
            case .circle:
                if let me = page.me {
                    CircleSheet(series: series, me: me) { presentation.close() }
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
                    presentation.close()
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
                    presentation.close()
                }
            case let .history(season):
                WatchHistorySheet(
                    page: page,
                    series: series,
                    initialSeason: season,
                    toast: toast,
                    asSheet: true
                ) {
                    presentation.close()
                }
            }
        }
    }

    private func paintSeasonRun(_ tiles: [EpisodeTile], unmark: Bool) {
        guard let page, !tiles.isEmpty else { return }
        let refs = tiles.map(\.ref)
        let skippedCodes = tiles.filter { $0.mark == .skipped }.map(\.code)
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
                    var undoCommands: [SeriesMarkCommand] = [.unmarkEpisodes(refs)]
                    if !skippedCodes.isEmpty {
                        undoCommands.append(.prefs(.init(skip: skippedCodes)))
                    }
                    _ = try await page.apply(.markEpisodes(items))
                    toast.show(MarkingCopy.markedMessage(what: what, when: "Just now"), undoLabel: "Undo") {
                        _ = try? await page.applyAll(undoCommands)
                    }
                }
            } catch {
                toast.show(MarkingCopy.errorMessage, isError: true)
            }
        }
    }

    private func toggleEpisodeTile(_ episode: EpisodeTile) {
        guard let page else { return }
        let wasWatched = episode.mark.isWatched
        let wasSkipped = episode.mark == .skipped
        let priorWhen = episode.previousWhen
        let what = MarkingCopy.episodeLabel(episode.ref, title: episode.title)
        let earlier: [Episode.Ref] = if !wasWatched, !wasSkipped,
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
                    var undoCommands: [SeriesMarkCommand] = [.unmarkEpisodes([episode.ref])]
                    if wasSkipped {
                        undoCommands.append(.prefs(.init(skip: [episode.code])))
                    }
                    _ = try await page.apply(.markEpisodes([.init(ref: episode.ref, when: .now)]))
                    let message = MarkingCopy.markedMessage(what: what, when: "Just now")
                    if !earlier.isEmpty {
                        let count = earlier.count
                        toast.show(
                            message,
                            undoLabel: "Undo",
                            undo: {
                                _ = try? await page.applyAll(undoCommands)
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
                                    toast.show(MarkingCopy.errorMessage, isError: true)
                                }
                            }
                        )
                    } else {
                        toast.show(message, undoLabel: "Undo") {
                            _ = try? await page.applyAll(undoCommands)
                        }
                    }
                }
            } catch {
                toast.show(MarkingCopy.errorMessage, isError: true)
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
            failureMessage: "Couldn’t update favourites"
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
            failureMessage: "Couldn’t update watchlist"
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
                    toast.show(failureMessage, isError: true)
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
                toast.show(MarkingCopy.errorMessage, isError: true)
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
