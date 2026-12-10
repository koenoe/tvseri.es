import SwiftUI

/// Every horizontal row (DESIGN.md, poster rows): edge to edge, under the
/// vertical bar, its first tile on the page margin and the next one peeking
/// past the visible edge. A flick travels as far as its momentum takes it and
/// lands with a tile on the page margin, as the web's `snap-x snap-mandatory`
/// (`row.css`): `.viewAligned(limitBehavior: .never)`, since the default
/// `.automatic` limits a swipe to one page in compact widths (closed and held
/// tall), which read as a row that won't flick. The row's caller gives it no horizontal padding: the margin
/// is the scroll content's, the page margin plus the safe area on that side,
/// so the first tile lines up with the section header above it and the last
/// one scrolls clear of the bar.
struct EdgeRow<Content: View>: View {
    var spacing: CGFloat?
    /// Where it opens: Decade's row opens at its end (now) and swipes back.
    var opensAtEnd = false
    /// Its content lays itself out (a `Layout` that is a row closed and a
    /// grid open wide, Decade's), rather than in the row's lazy stack.
    var arranged = false
    /// Holds still: the content fits (that grid open wide).
    var still = false
    /// Told which tiles show (their `ForEach` ids, at least half in view) as
    /// the row scrolls, for a row that fetches ahead (`PosterRow`).
    var onTilesShow: (([Int]) -> Void)?
    @ViewBuilder let content: Content

    @Environment(\.pose) private var pose
    @State private var insets = EdgeInsets()

    var body: some View {
        ScrollView(.horizontal) {
            row.scrollTargetLayout()
        }
        .scrollDisabled(still)
        .defaultScrollAnchor(opensAtEnd ? .trailing : .leading, for: .initialOffset)
        .modifier(TilesShowing(action: onTilesShow))
        // Aligns to the content margin below, so a tile lands on the page
        // margin, not at x = 0.
        .scrollTargetBehavior(.viewAligned(limitBehavior: .never))
        .contentMargins(.leading, Spacing.page + insets.leading, for: .scrollContent)
        .contentMargins(.trailing, Spacing.page + insets.trailing, for: .scrollContent)
        .scrollIndicators(.hidden)
        .scrollClipDisabled()
        // Under the vertical bar's glass to the display's edge; the safe
        // area it covers comes back as the content's margin above.
        .ignoresSafeArea(.container, edges: .horizontal)
        .onGeometryChange(for: EdgeInsets.self) { $0.safeAreaInsets } action: {
            if insets.movedPastAPoint(to: $0) { insets = $0 }
        }
    }
}

private extension EdgeInsets {
    /// Whether a side moved a point or more. The row's margins come from
    /// its own safe area, and the margins move the row: where that safe
    /// area is fractional (83.83 on a person's page, the closed display
    /// turned on its side), a margin written lands the row's edge on a half
    /// pixel, the row rounds a pixel over, its trailing safe area measures
    /// 83.5, and each write sends the layout round again, for good (10 Dec:
    /// the scene's update never finished and the watchdog killed the app).
    /// A real change is the sensor housing or the bar: tens of points.
    func movedPastAPoint(to next: EdgeInsets) -> Bool {
        abs(next.leading - leading) >= 1 || abs(next.trailing - trailing) >= 1
    }
}

extension EdgeRow {
    /// Fixed per row, so the branch never flips.
    @ViewBuilder private var row: some View {
        if arranged {
            content
        } else {
            LazyHStack(alignment: .top, spacing: spacing ?? pose.gutter) {
                content
            }
        }
    }
}

/// Tracks the row's showing tiles only where someone asks, so the other rows
/// carry no tracker. Fixed per row, so the branch never flips.
private struct TilesShowing: ViewModifier {
    let action: (([Int]) -> Void)?

    func body(content: Content) -> some View {
        if let action {
            content.onScrollTargetVisibilityChange(idType: Int.self, threshold: 0.5, action)
        } else {
            content
        }
    }
}

extension Pose {
    /// Poster widths per pose: the web's row rule (`row-tiles-poster`,
    /// `(row − start − n × gap) / (n + peek)`) at the Duo's widths. Closed
    /// the phone's fixed 140; held tall (669, 3 + 0.45 peek, gap 12) 174.2;
    /// open wide (951, 4 + 0.49, gap 16) 190.4 (owner, 7 Dec: production
    /// over the boards' 172 and 188).
    var posterWidth: CGFloat {
        switch self {
        case .closed: 140
        case .tall: (669 - Spacing.page - 3 * Spacing.s12) / 3.45
        case .wide: (951 - Spacing.page - 4 * Spacing.s16) / 4.49
        }
    }

    /// A 16:9 card's width per pose: the web's `row-tiles-backdrop` by the
    /// same rule. Closed (466, 1 + 0.25 peek, gap 12) 337.6; held tall (669,
    /// 2 + 0.25, gap 12) 272.4; open wide (951, 2 + 0.27, gap 16) 390.7.
    var backdropWidth: CGFloat {
        switch self {
        case .closed: (466 - Spacing.page - Spacing.s12) / 1.25
        case .tall: (669 - Spacing.page - 2 * Spacing.s12) / 2.25
        case .wide: (951 - Spacing.page - 2 * Spacing.s16) / 2.27
        }
    }

    /// A numbered row's tile (`row-tiles-ranked`) by the same rule: closed
    /// (2 + 0.45, gap 12) 167.3; held tall (3 + 0.45, gap 12) 174.2; open
    /// wide (3 + 0.45, gap 16) 252.5. The poster takes `rankedPosterShare`.
    var rankedTile: CGFloat {
        switch self {
        case .closed: (466 - Spacing.page - 2 * Spacing.s12) / 2.45
        case .tall: (669 - Spacing.page - 3 * Spacing.s12) / 3.45
        case .wide: (951 - Spacing.page - 3 * Spacing.s16) / 3.45
        }
    }

    /// 72% of the tile on a phone, 180 of 290 from 640.
    var rankedPosterShare: CGFloat {
        self == .closed ? 0.72 : 180 / 290
    }

    /// r10, r12 from 768 (the web's `--tile-radius`, Guide · Components).
    var posterRadius: CGFloat {
        self == .wide ? 12 : 10
    }
}
