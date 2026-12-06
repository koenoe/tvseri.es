import Core
import SwiftUI

/// The series page from top to bottom, in the web's order: the hero owning
/// the first screen, Created by and the cast, the season and its wall, then
/// Recommendations, Storyline with its keywords, and Information.
struct SeriesBody: View {
    let page: SeriesPage
    let series: Series
    let episodes: Namespace.ID
    @Binding var sheet: SeriesSheet?

    @Environment(\.pose) private var pose
    /// The first screen's height: the hero hangs from its foot.
    @State private var firstScreen: CGFloat = 0

    var body: some View {
        let ink = Color(ink: series.art.backdropColor)
        ScrollView {
            VStack(alignment: .leading, spacing: 0) {
                SeriesHero(series: series, firstScreen: firstScreen) { sheet = .storyline }
                VStack(alignment: .leading, spacing: pose.sectionGap) {
                    CreatorsAndCast(series: series) { sheet = .credits }
                    SeasonSection(page: page, series: series, episodes: episodes) { ref in
                        sheet = .episode(ref)
                    }
                    RecommendationsRow(recommendations: series.recommendations)
                    StorylineSection(series: series)
                    InformationSection(information: series.information)
                }
                .padding(.top, Spacing.s32)
                .padding(.bottom, Spacing.s48)
                .padding(.horizontal, Spacing.page)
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
