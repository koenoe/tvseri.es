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

    var body: some View {
        Group {
            if let page {
                SeriesContent(page: page, initialSeason: initialSeason, initialEpisode: initialEpisode)
            } else {
                // The opening tile's colour and backdrop on frame 0 before
                // `.task` creates `SeriesPage`, so nothing flashes black.
                ZStack(alignment: .top) {
                    Color(ink: groundHint).ignoresSafeArea()
                    if !backdropHint.isEmpty {
                        HeroArt(
                            backdrop: backdropHint,
                            color: groundHint,
                            height: pose == .tall ? 720 : 520
                        )
                        .ignoresSafeArea(.container, edges: [.top, .horizontal])
                    }
                }
            }
        }
        .task(id: id) {
            let page = page ?? SeriesPage(id: id, region: Locale.current.region?.identifier ?? "US", model: model)
            self.page = page
            await page.load()
            if let season = initialSeason {
                await page.select(season: season)
            }
        }
    }
}

/// The page once its model exists: the series, its loading ghost, or why
/// there's nothing to show.
private struct SeriesContent: View {
    let page: SeriesPage
    var initialSeason: Int?
    var initialEpisode: Int?

    @Environment(\.seriesGroundHint) private var groundHint
    @Environment(\.seriesBackdropHint) private var backdropHint
    /// Native `.sheet` presentation state — explicit `@State` (never a computed
    /// binding flipping during a pose rotation) so UIKit presentations never
    /// wedge when folding or rotating between open wide and portrait.
    @State private var presentedSheet: SeriesSheet?
    /// In-page panel state (`SeriesInspector`: right-pane open wide, or
    /// bar-clearing bottom card closed).
    @State private var presentedPanel: SeriesInspector.Panel?
    /// Full-screen Watch History editor (`DESIGN.md:332`).
    @State private var historyCoverSeason: HistoryTarget?
    @State private var toast = ToastCenter()
    @State private var openedInitialEpisode = false
    @State private var synopsisColumn: SynopsisColumn?
    @State private var moreButtonFrame = CGRect.zero
    @Namespace private var episodes
    @Environment(AppModel.self) private var model
    @Environment(\.pose) private var pose
    @Environment(\.kitWide) private var kitWide

    private struct HistoryTarget: Identifiable {
        let id = UUID()
        let season: Int?
    }
    #if DEBUG
    @Environment(\.launchOptions) private var launchOptions
    #endif

    var body: some View {
        content
            .navigationTitle(page.series?.title ?? "")
            .toolbarTitleDisplayMode(.inline)
            // The page draws its own title over the art; the bar keeps Back
            // (and the title for VoiceOver and the back menu), then the
            // page's own capsule [Share · ⋯].
            .toolbar(removing: .title)
            .toolbar {
                if let series = page.series {
                    SeriesToolbar(series: series) {
                        open(.remote)
                    }
                }
            }
            .sheet(item: $presentedSheet) { sheet in
                sheetContent(sheet)
            }
            .fullScreenCover(item: $historyCoverSeason) { target in
                if let series = page.series {
                    WatchHistorySheet(
                        page: page,
                        series: series,
                        initialSeason: target.season,
                        toast: toast
                    ) {
                        historyCoverSeason = nil
                    }
                }
            }
            .overlay {
                if let series = page.series {
                    SeriesInspector(
                        page: page,
                        series: series,
                        toast: toast,
                        panel: presentedPanel,
                        remoteAnchor: moreButtonFrame,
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
                        }
                    }
                }
            }
            .overlay {
                ToastOverlay(center: toast)
            }
            .onChange(of: model.phase) { _, _ in
                Task { await page.reloadForPhaseChange() }
            }
            // If a pose change moves out of a panel-hosted pose, close it
            // cleanly without racing a UIKit sheet presentation mid-rotation.
            .onChange(of: pose) { _, next in
                if next == .tall {
                    presentedPanel = nil
                }
            }
            .task(id: page.series?.id) {
                guard page.series != nil, !openedInitialEpisode,
                      let season = initialSeason, let episode = initialEpisode,
                      presentedSheet == nil else { return }
                openedInitialEpisode = true
                open(.episode(Episode.Ref(seasonNumber: season, episodeNumber: episode)))
            }
            #if DEBUG
            // Debug's start: `-TVSOpenEpisode 4:1` or `-TVSOpenSheet credits`
            // opens that sheet once the series is in (UI tests, snapshots).
            .task(id: page.series?.id) {
                if page.series != nil, let start = launchOptions.openSheet,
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
        Group {
            if let series = page.series {
                SeriesBody(
                    page: page,
                    series: series,
                    episodes: episodes,
                    onOpenSheet: open,
                    onMarkEpisode: toggleEpisodeTile,
                    onPromptStarting: {
                        runMark(.prefs(.init(firstTracking: "starting")), message: nil)
                    },
                    onPromptFinished: finishWholeSeriesUnknown,
                    onPromptNotNow: {
                        runMark(.prefs(.init(firstTracking: "dismissed")), message: nil)
                    },
                    onToggleWholeSeries: toggleWholeSeries,
                    onToggleFavourite: toggleFavourite,
                    onToggleWatchlist: toggleWatchlist,
                    synopsisColumn: $synopsisColumn
                )
                .transition(.opacity)
            } else if let failure = page.failure {
                SeriesFailure(failure: failure) {
                    Task { await page.load() }
                }
            } else {
                // The real page on a placeholder answer (no seasons, so it
                // asks for nothing): keeps the ground ink and opening backdrop
                // solid while only the placeholder content pulses inside.
                SeriesBody(
                    page: page,
                    series: .placeholder(ground: groundHint, backdrop: backdropHint),
                    episodes: episodes,
                    onOpenSheet: { _ in },
                    synopsisColumn: .constant(nil),
                    loading: true
                )
                .transition(.opacity)
            }
        }
        // A quick crossfade in place from the placeholder to the page.
        .animation(.easeOut(duration: 0.3), value: page.series == nil)
    }

    private func open(_ target: SeriesSheet) {
        switch target {
        case .credits:
            if kitWide || pose == .closed {
                presentedSheet = nil
                withAnimation(.snappy(duration: 0.28)) { presentedPanel = .credits }
            } else {
                presentedPanel = nil
                presentedSheet = .credits
            }
        case .storyline:
            if kitWide || pose == .closed {
                presentedSheet = nil
                withAnimation(.snappy(duration: 0.28)) { presentedPanel = .storyline }
            } else {
                presentedPanel = nil
                presentedSheet = .storyline
            }
        case .circle:
            if kitWide || pose == .closed {
                presentedSheet = nil
                withAnimation(.snappy(duration: 0.28)) { presentedPanel = .circle }
            } else {
                presentedPanel = nil
                presentedSheet = .circle
            }
        case let .history(season):
            presentedPanel = nil
            presentedSheet = nil
            historyCoverSeason = HistoryTarget(season: season)
        case .upTo:
            if pose == .closed {
                presentedSheet = nil
                withAnimation(.snappy(duration: 0.28)) { presentedPanel = .upTo }
            } else {
                presentedPanel = nil
                presentedSheet = .upTo
            }
        case .remote:
            if kitWide || pose == .closed {
                presentedSheet = nil
                if kitWide, let series = page.series {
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
            if kitWide || pose == .closed {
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

    @ViewBuilder private func sheetContent(_ sheet: SeriesSheet) -> some View {
        if let series = page.series {
            switch sheet {
            case let .episode(ref):
                EpisodeSheet(
                    series: series,
                    start: ref,
                    page: page,
                    toast: toast,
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
                    onOpenHistory: { open(.history(season: page.selectedSeason)) }
                )
            case .upTo:
                UpToSheet(page: page, series: series, toast: toast) { presentedSheet = nil }
            case .history:
                EmptyView()
            }
        }
    }

    private func toggleEpisodeTile(_ episode: EpisodeTile) {
        let wasWatched = episode.mark == .watched || episode.mark == .undated
        Task {
            do {
                if wasWatched {
                    _ = try await page.apply(.unmarkEpisodes([episode.ref]))
                    toast.show("Unmarked \(episode.code)", undoLabel: "Undo") {
                        _ = try? await page.apply(.markEpisodes([.init(ref: episode.ref, when: .now)]))
                    }
                } else {
                    _ = try await page.apply(.markEpisodes([.init(ref: episode.ref, when: .now)]))
                    toast.show("Marked \(episode.code) watched", undoLabel: "Undo") {
                        _ = try? await page.apply(.unmarkEpisodes([episode.ref]))
                    }
                }
            } catch {
                toast.show("Couldn't update \(episode.code)")
            }
        }
    }

    private func toggleWholeSeries() {
        let wasFinished = page.me?.allWatched == true
        Task {
            do {
                if wasFinished {
                    _ = try await page.apply(.unmarkScope(seasonNumber: nil))
                    toast.show("Unmarked the whole series", undoLabel: "Undo") {
                        _ = try? await page.apply(.markScope(seasonNumber: nil, when: .now))
                    }
                } else {
                    _ = try await page.apply(.markScope(seasonNumber: nil, when: .now))
                    toast.show("Marked the whole series watched", undoLabel: "Undo") {
                        _ = try? await page.apply(.unmarkScope(seasonNumber: nil))
                    }
                }
            } catch {
                toast.show("Couldn't save — try again")
            }
        }
    }

    /// Matches web `answerFirstTracking(seriesId, 'finished')`: marks every aired
    /// episode `"I don't remember"` (`.unknown`) and dismisses the prompt card.
    private func finishWholeSeriesUnknown() {
        Task {
            do {
                _ = try await page.apply(.prefs(.init(firstTracking: "finished")))
                _ = try await page.apply(.markScope(seasonNumber: nil, when: .unknown))
                toast.show("Marked the whole series watched", undoLabel: "Undo") {
                    _ = try? await page.apply(.unmarkScope(seasonNumber: nil))
                }
            } catch {
                toast.show("Couldn't save — try again")
            }
        }
    }

    private func toggleFavourite() {
        let next = !(page.me?.lists.favourite ?? false)
        Task {
            do {
                _ = try await page.apply(.setInList(list: .favorites, value: next))
                toast.show(next ? "Added to favourites" : "Removed from favourites", undoLabel: "Undo") {
                    _ = try? await page.apply(.setInList(list: .favorites, value: !next))
                }
            } catch {
                toast.show("Couldn't update favourites")
            }
        }
    }

    private func toggleWatchlist() {
        if let me = page.me, me.started && !me.lists.watchlist {
            toast.show("Already watching — watchlist is for series you haven't started")
            return
        }
        let next = !(page.me?.lists.watchlist ?? false)
        Task {
            do {
                _ = try await page.apply(.setInList(list: .watchlist, value: next))
                toast.show(next ? "Added to watchlist" : "Removed from watchlist", undoLabel: "Undo") {
                    _ = try? await page.apply(.setInList(list: .watchlist, value: !next))
                }
            } catch {
                toast.show("Couldn't update watchlist")
            }
        }
    }

    private func runMark(_ command: SeriesMarkCommand, message: String?) {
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
