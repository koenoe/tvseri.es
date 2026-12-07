import Core
import SwiftUI

/// The series page from top to bottom, in the web's order (`ShowContent`):
/// the hero owning the first screen; Created by and the cast 24 under it;
/// the season and its wall; Recommendations a section under the wall; then
/// the lower band (Storyline, its keywords, Information) on the web's darker
/// tint, edge to edge down to the page's foot. Each section sets its own
/// page margin, so rows and the band can run under the vertical bar.
struct SeriesBody: View {
    let page: SeriesPage
    let series: Series
    let episodes: Namespace.ID
    let onOpenSheet: (SeriesSheet) -> Void
    var onMarkEpisode: ((EpisodeTile) -> Void)? = nil
    var onPromptStarting: (() -> Void)? = nil
    var onPromptFinished: ((ScopeMarkWhen) -> Void)? = nil
    var onPromptNotNow: (() -> Void)? = nil
    var onMarkWholeSeries: ((ScopeMarkWhen) -> Void)? = nil
    var onUnmarkWholeSeries: (() -> Void)? = nil
    var onToggleFavourite: (() -> Void)? = nil
    var onToggleWatchlist: (() -> Void)? = nil
    /// The synopsis sheet's column, measured by the hero.
    @Binding var synopsisColumn: SynopsisColumn?
    /// The loading page: the season block's ghosts hold the wall's place.
    var loading = false

    @Environment(\.pose) private var pose
    /// The first screen's height: the hero hangs from its foot.
    @State private var firstScreen: CGFloat = 0

    var body: some View {
        let ink = Color(ink: series.art.backdropColor)
        ScrollView {
            VStack(alignment: .leading, spacing: 0) {
                SeriesHero(
                    series: series,
                    me: loading ? nil : page.me,
                    firstScreen: firstScreen,
                    synopsisColumn: $synopsisColumn,
                    loading: loading,
                    onReadMore: { onOpenSheet(.storyline) },
                    onOpenCircle: { onOpenSheet(.circle) },
                    onOpenHistory: { onOpenSheet(.history(season: page.selectedSeason)) },
                    onOpenUpTo: { onOpenSheet(.upTo) },
                    onPromptStarting: onPromptStarting,
                    onPromptFinished: onPromptFinished,
                    onPromptNotNow: onPromptNotNow,
                    onMarkWholeSeries: onMarkWholeSeries,
                    onUnmarkWholeSeries: onUnmarkWholeSeries,
                    onToggleFavourite: onToggleFavourite,
                    onToggleWatchlist: onToggleWatchlist
                )
                // The boards' next screen: Created by, 32/36 under it the cast
                // faces (`CreatorsAndCast`), then 32 to the season block.
                VStack(alignment: .leading, spacing: 0) {
                    VStack(alignment: .leading, spacing: Spacing.s32) {
                        CreatorsAndCast(series: series) { onOpenSheet(.credits) }
                        if loading {
                            SeasonGhost()
                        } else {
                            SeasonSection(
                                page: page,
                                series: series,
                                episodes: episodes,
                                onEpisode: { ref in onOpenSheet(.episode(ref)) },
                                onMarkEpisode: onMarkEpisode
                            )
                        }
                    }
                    .padding(.horizontal, Spacing.page)
                    if !series.recommendations.isEmpty {
                        RecommendationsRow(recommendations: series.recommendations)
                            .padding(.top, pose.sectionGap)
                    }
                    LowerBand(series: series)
                        .padding(.top, series.recommendations.isEmpty ? pose.sectionGap : Spacing.s16)
                }
                .modifier(ConditionalPlaceholder(active: loading))
            }
        }
        // The art runs to the top edge, under the status bar and Back.
        .ignoresSafeArea(.container, edges: .top)
        // The hero hangs from the screen's foot closed and open wide (the
        // bar is at the side; the home indicator's inset counts as screen),
        // from the tab bar held tall.
        .onScrollGeometryChange(for: CGFloat.self) { [pose] geometry in
            geometry.containerSize.height + (pose == .tall ? -geometry.contentInsets.bottom : geometry.contentInsets.bottom)
        } action: { _, height in
            firstScreen = max(0, height)
        }
        .scrollIndicators(.hidden)
        .background(ink.ignoresSafeArea())
    }
}
