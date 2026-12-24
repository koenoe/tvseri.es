import Core
import SwiftUI

/// The lower band (the web's `Storyline` in `LOWER_BAND`; Show · lower page):
/// the page colour under black at 10% (`after:bg-black/10`), edge to edge
/// under the vertical bar and on past the page's foot, holding Storyline
/// with its keywords and then Information.
struct LowerBand: View {
    let series: Series

    @Environment(\.pose) private var pose

    var body: some View {
        VStack(alignment: .leading, spacing: Spacing.s40) {
            if !series.description.isEmpty {
                StorylineSection(series: series)
            }
            InformationSection(series: series)
        }
        .padding(.horizontal, Spacing.page)
        .padding(.top, pose == .wide ? Spacing.s48 : Spacing.s40)
        .padding(.bottom, pose.sectionGap)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(alignment: .top) {
            // Runs past the foot so an overscroll or the home indicator's
            // inset never shows a stripe of page colour under the band.
            Color.black.opacity(0.1)
                .padding(.bottom, -Spacing.s64 * 8)
                .ignoresSafeArea(.container, edges: .horizontal)
                .accessibilityHidden(true)
        }
    }
}

/// The band's section header to its content: 16 closed and held tall
/// (Closed · Information), 24 open wide (Open wide · Information and
/// Storyline).
extension Pose {
    var bandHeadGap: CGFloat { self == .wide ? Spacing.headGap : Spacing.s16 }
}

/// Storyline: the whole description in its box, as tall as its own text
/// (`STORYLINE_BOX`, `self-start`), the keywords beside it open wide (the
/// right display, level with the box) and under it otherwise, 24 apart.
struct StorylineSection: View {
    let series: Series

    @Environment(\.pose) private var pose

    var body: some View {
        VStack(alignment: .leading, spacing: pose.bandHeadGap) {
            SectionHeader(title: .seriesStoryline)
            FoldPanes(stackSpacing: Spacing.s24) {
                box
            } trailing: {
                KeywordChips(series.keywords)
            }
        }
    }

    private var box: some View {
        Text(series.description)
            .kitFont(.body)
            .foregroundStyle(.white.opacity(0.8))
            .fixedSize(horizontal: false, vertical: true)
            .padding(Spacing.cardPad)
            .frame(maxWidth: .infinity, alignment: .leading)
            .background(.white.opacity(0.035), in: .rect(cornerRadius: 12))
    }
}
