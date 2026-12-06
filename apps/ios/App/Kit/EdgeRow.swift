import SwiftUI

/// Every horizontal row (DESIGN.md, poster rows): edge to edge, under the
/// vertical bar, its first tile on the page margin and the next one peeking
/// past the visible edge, snapping tile by tile. The row's caller gives it
/// no horizontal padding; the margin is the scroll content's.
struct EdgeRow<Content: View>: View {
    var spacing: CGFloat? = nil
    @ViewBuilder let content: Content

    @Environment(\.pose) private var pose

    var body: some View {
        ScrollView(.horizontal) {
            LazyHStack(alignment: .top, spacing: spacing ?? pose.gutter) {
                content
            }
            .scrollTargetLayout()
        }
        .contentMargins(.horizontal, Spacing.page, for: .scrollContent)
        .scrollIndicators(.hidden)
        .scrollClipDisabled()
        .scrollTargetBehavior(.viewAligned)
        // Under the vertical bar's glass to the display's edge.
        .ignoresSafeArea(.container, edges: .horizontal)
    }
}

extension Pose {
    /// Poster widths per pose (DESIGN.md): 140 closed, ≈ 172 held tall,
    /// ≈ 188 open wide, so 2, 3 and 4 fit with the next one peeking.
    var posterWidth: CGFloat {
        switch self {
        case .closed: 140
        case .tall: 172
        case .wide: 188
        }
    }

    /// TOKENS.md: r10, r12 over 160 wide.
    var posterRadius: CGFloat {
        posterWidth > 160 ? 12 : 10
    }
}
