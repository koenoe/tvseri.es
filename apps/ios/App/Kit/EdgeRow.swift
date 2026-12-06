import SwiftUI

/// Every horizontal row (DESIGN.md, poster rows): edge to edge, under the
/// vertical bar, its first tile on the page margin and the next one peeking
/// past the visible edge, snapping tile by tile (`.viewAligned`, as
/// IceCubesApp's media strip and Swiftfin's PosterHStack snap to their
/// leading edge). The row's caller gives it no horizontal padding: the margin
/// is the scroll content's, the page margin plus the safe area on that side,
/// so the first tile lines up with the section header above it and the last
/// one scrolls clear of the bar.
struct EdgeRow<Content: View>: View {
    var spacing: CGFloat?
    @ViewBuilder let content: Content

    @Environment(\.pose) private var pose
    @State private var insets = EdgeInsets()

    var body: some View {
        ScrollView(.horizontal) {
            LazyHStack(alignment: .top, spacing: spacing ?? pose.gutter) {
                content
            }
            .scrollTargetLayout()
        }
        .contentMargins(.leading, Spacing.page + insets.leading, for: .scrollContent)
        .contentMargins(.trailing, Spacing.page + insets.trailing, for: .scrollContent)
        .scrollIndicators(.hidden)
        .scrollClipDisabled()
        .scrollTargetBehavior(.viewAligned)
        // Under the vertical bar's glass to the display's edge; the safe
        // area it covers comes back as the content's margin above.
        .ignoresSafeArea(.container, edges: .horizontal)
        .onGeometryChange(for: EdgeInsets.self) { $0.safeAreaInsets } action: { insets = $0 }
    }
}

extension Pose {
    /// Poster widths per pose (DESIGN.md, the boards' rows): 140 closed,
    /// ≈ 172 held tall, 188 open wide, so 2, 3 and 4 sit on the page with
    /// the next one peeking under the bar.
    var posterWidth: CGFloat {
        switch self {
        case .closed: 140
        case .tall: 172
        case .wide: 188
        }
    }

    /// r10, r12 for a poster over 160 wide (DESIGN.md, Radii).
    var posterRadius: CGFloat {
        posterWidth > 160 ? 12 : 10
    }
}
