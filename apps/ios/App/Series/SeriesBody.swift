import Core
import SwiftUI

/// The series page from top to bottom, in the web's order (`ShowContent`):
/// the hero owning the first screen; Created by and the cast 24 under it;
/// the season and its wall; Recommendations a section under the wall; then
/// the lower band (Storyline, its keywords, Information) on the web's darker
/// tint, edge to edge down to the page's foot. Each section sets its own
/// page margin, so rows and the band can run under the vertical bar.
struct SeriesBody: View {
    let page: SeriesPage?
    let series: Series
    let episodes: Namespace.ID
    let onOpenSheet: (SeriesSheet) -> Void
    var onMarkEpisode: MarkEpisode? = nil
    var onPaintSeasonRun: (([EpisodeTile], Bool) -> Void)? = nil
    var onPromptStarting: (() -> Void)? = nil
    var onPromptFinished: (() -> Void)? = nil
    var onPromptNotNow: (() -> Void)? = nil
    var onToggleWholeSeries: (() -> Void)? = nil
    var onToggleFavourite: (() -> Void)? = nil
    var onToggleWatchlist: (() -> Void)? = nil
    var onMarkWholeUndated: (() -> Void)? = nil
    var episodeMenuActions: EpisodeMenuActions? = nil
    var meOverride: SeriesMe? = nil
    /// The synopsis sheet's column, measured by the hero.
    @Binding var synopsisColumn: SynopsisColumn?
    /// Coordinated with `SeriesContent`'s `OverlayPresenter`.
    @Binding var seasonPopoverOpen: Bool
    /// The loading page: the season block's ghosts hold the wall's place.
    var loading = false
    /// Tri-state prompt visibility computed once per visit in `SeriesContent`.
    var promptHint: PromptHint = .show
    /// Disables scrolling behind open overlays (`ClosedBottomCard`, `SeriesWidePanels`).
    var scrollDisabled = false

    @Environment(\.pose) private var pose
    @Environment(\.windowSize) private var windowSize
    @Environment(\.windowSafeTop) private var windowSafeTop
    /// The first screen's height: the hero hangs from its foot.
    @State private var firstScreen: CGFloat = 0
    /// The page's offset, set only to keep the row read through a turn.
    @State private var position = ScrollPosition()
    @State private var reading = ReadingPlace()

    var body: some View {
        let ink = Color(ink: series.art.backdropColor)
        let resolvedMe = page?.me ?? meOverride
        let tabBarAtFoot = pose.tabBarAtFoot(windowSafeTop: windowSafeTop)
        let resolvedFirstScreen = firstScreen > 0
            ? firstScreen
            : (tabBarAtFoot ? max(0, windowSize.height - 84) : windowSize.height)
        ScrollView {
            VStack(alignment: .leading, spacing: 0) {
                SeriesHero(
                    series: series,
                    me: resolvedMe,
                    meFailed: page?.meFailed ?? false,
                    wholeSeriesBusy: page?.busyScope == true,
                    firstScreen: resolvedFirstScreen,
                    synopsisColumn: $synopsisColumn,
                    loading: loading,
                    promptHint: promptHint,
                    onReadMore: { onOpenSheet(.storyline) },
                    onRetryMe: {
                        await page?.retryMe()
                    },
                    onOpenCircle: { onOpenSheet(.circle) },
                    onOpenHistory: { onOpenSheet(.history(season: nil)) },
                    onOpenUpTo: { onOpenSheet(.upTo) },
                    onPromptStarting: onPromptStarting,
                    onPromptFinished: onPromptFinished,
                    onPromptNotNow: onPromptNotNow,
                    onToggleWholeSeries: onToggleWholeSeries,
                    onToggleFavourite: onToggleFavourite,
                    onToggleWatchlist: onToggleWatchlist,
                    onMarkWholeUndated: onMarkWholeUndated
                )
                .recordsSnapshotFrame("hero")
                // The boards' next screen: Created by, 32/36 under it the cast
                // faces (`CreatorsAndCast`), then 32 to the season block.
                // Redacted while loading; each block pulses on its own
                // (`placeholderPage`), never the page as one layer.
                VStack(alignment: .leading, spacing: 0) {
                    VStack(alignment: .leading, spacing: Spacing.s32) {
                        CreatorsAndCast(series: series) { onOpenSheet(.credits) }
                            .ghostPulse(loading)
                            .recordsSnapshotFrame("cast")
                        if series.castFailed, !loading {
                            // The web's per-section failure, in the faces' place.
                            SectionFailedSlot(title: "The cast", height: 120, inset: false) {
                                await page?.load()
                            }
                        }
                        if loading || page == nil {
                            SeasonGhost()
                        } else if let page {
                            SeasonSection(
                                page: page,
                                series: series,
                                episodes: episodes,
                                seasonPopoverOpen: $seasonPopoverOpen,
                                onEpisode: { ref in onOpenSheet(.episode(ref)) },
                                onMarkEpisode: onMarkEpisode,
                                onPaintSeasonRun: onPaintSeasonRun,
                                onOpenSeasonPanel: { onOpenSheet(.season) }
                            )
                            .environment(\.episodeMenuActions, episodeMenuActions)
                            .recordsSnapshotFrame("season")
                        }
                    }
                    .padding(.horizontal, Spacing.page)
                    .padding(.top, pose == .closed ? Spacing.s8 : Spacing.s16)
                    if !series.recommendations.isEmpty {
                        RecommendationsRow(recommendations: series.recommendations)
                            .ghostPulse(loading)
                            .recordsSnapshotFrame("recommendations")
                            .padding(.top, pose.sectionGap)
                    } else if series.recommendationsFailed, !loading {
                        SectionFailedSlot(title: "Recommendations", height: 200) {
                            await page?.load()
                        }
                        .padding(.top, pose.sectionGap)
                    }
                    LowerBand(series: series)
                        .ghostPulse(loading)
                        .recordsSnapshotFrame("lower")
                        .padding(.top, pose.sectionGap)
                }
                .placeholderPage(loading)
            }
            .coordinateSpace(.named(ReadingPlace.space))
            .environment(\.readingPlace, reading)
        }
        .scrollPosition($position)
        // The art runs to the top edge, under the status bar and Back.
        .ignoresSafeArea(.container, edges: .top)
        .ignoresSafeArea(.keyboard)
        // The hero hangs from the screen's foot where the bar is at the side
        // (the Duo closed and open wide; the home indicator's inset counts
        // as screen), from the tab bar where it floats at the foot (held
        // tall, and other iPhones upright).
        .onScrollGeometryChange(for: CGFloat.self) { [tabBarAtFoot] geometry in
            geometry.containerSize.height + (tabBarAtFoot ? -geometry.contentInsets.bottom : geometry.contentInsets.bottom)
        } action: { _, height in
            firstScreen = max(0, height)
        }
        .onScrollGeometryChange(for: ReadingPlace.Viewport.self) { geometry in
            ReadingPlace.Viewport(
                visible: geometry.visibleRect,
                contentWidth: geometry.contentSize.width,
                contentHeight: geometry.contentSize.height,
                insets: geometry.contentInsets
            )
        } action: { old, new in
            reading.scrolled(from: old, to: new)
        }
        .onScrollPhaseChange { _, phase in
            if phase == .tracking || phase == .interacting { reading.viewerScrolls() }
        }
        .onAppear {
            reading.scrollTo = { [position = $position] y in
                // No animation: the row stays where the eye is.
                var instant = Transaction()
                instant.disablesAnimations = true
                withTransaction(instant) { position.wrappedValue.scrollTo(y: y) }
            }
        }
        .scrollIndicators(.hidden)
        .scrollDisabled(scrollDisabled)
        .background(ink.ignoresSafeArea())
    }
}
