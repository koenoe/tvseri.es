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
    @Binding var sheet: SeriesSheet?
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
                SeriesHero(series: series, firstScreen: firstScreen, synopsisColumn: $synopsisColumn) { sheet = .storyline }
                // The boards' next screen: Created by, the faces 12 under it,
                // then 20 more (12 + 20 + 12) to the season block.
                VStack(alignment: .leading, spacing: Spacing.s12) {
                    CreatorsAndCast(series: series) { sheet = .credits }
                    Color.clear.frame(height: Spacing.s20)
                    if loading {
                        SeasonGhost()
                    } else {
                        SeasonSection(page: page, series: series, episodes: episodes) { ref in
                            sheet = .episode(ref)
                        }
                    }
                }
                .padding(.top, Spacing.s24)
                .padding(.horizontal, Spacing.page)
                RecommendationsRow(recommendations: series.recommendations)
                    .padding(.top, pose.sectionGap)
                LowerBand(series: series)
                    .padding(.top, Spacing.s16)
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
