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
struct EdgeRow<ID: Hashable & Sendable, Content: View>: View {
    var spacing: CGFloat?
    /// Where it opens: Decade's row opens at its end (now) and swipes back.
    var opensAtEnd = false
    /// Its content lays itself out (a `Layout` that is a row closed and a
    /// grid open wide, Decade's), rather than in the row's lazy stack.
    var arranged = false
    /// Holds still: the content fits (that grid open wide).
    var still = false
    let pictures: RowPictures<ID>
    @ViewBuilder let content: Content

    @Environment(\.pose) private var pose
    @State private var insets = EdgeInsets()

    var body: some View {
        ScrollView(.horizontal) {
            row
        }
        .scrollDisabled(still)
        .modifier(OpensAtEnd(on: opensAtEnd, still: still))
        .modifier(TilesShowing(pictures: pictures))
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
        leading.movedPastAPoint(to: next.leading) || trailing.movedPastAPoint(to: next.trailing)
    }
}

extension EdgeRow {
    /// Fixed per row, so the branch never flips. Each branch marks its own
    /// layout: on the `if` itself `scrollTargetLayout()` does nothing, and no
    /// row snaps.
    @ViewBuilder private var row: some View {
        if arranged {
            content.scrollTargetLayout()
        } else {
            LazyHStack(alignment: .top, spacing: spacing ?? pose.gutter) {
                content
            }
            .scrollTargetLayout()
        }
    }
}

/// Decade's row opens at its end (the web's reversed row): held at the
/// trailing edge until the viewer scrolls it, through every change of its
/// content, margins or width (its safe-area margin lands a pass after the
/// first layout, and a turn from the still grid open wide hands it a new
/// width), and again whenever it stops holding still. An initial-offset
/// anchor alone is taken once, before those changes, and left the row past
/// its end with its newest door off screen. Fixed per row, so the branch
/// never flips; the other rows open at their start as a scroll view does.
private struct OpensAtEnd: ViewModifier {
    let on: Bool
    let still: Bool

    @State private var position = ScrollPosition(edge: .trailing)
    @State private var moved = false

    func body(content: Content) -> some View {
        if on {
            content
                .scrollPosition($position)
                .onScrollGeometryChange(for: Extent.self) { Extent($0) } action: { _, _ in
                    if !moved { position.scrollTo(edge: .trailing) }
                }
                .onScrollPhaseChange { _, phase in
                    if phase == .interacting { moved = true }
                }
                .onChange(of: still) { _, still in
                    guard !still else { return }
                    moved = false
                    position.scrollTo(edge: .trailing)
                }
        } else {
            content
        }
    }

    /// What decides where the end is.
    private struct Extent: Equatable {
        let content: CGFloat
        let container: CGFloat
        let insets: CGFloat

        init(_ geometry: ScrollGeometry) {
            content = geometry.contentSize.width
            container = geometry.containerSize.width
            insets = geometry.contentInsets.leading + geometry.contentInsets.trailing
        }
    }
}

/// A tile not yet built by LazyHStack cannot request its own picture.
private struct TilesShowing<ID: Hashable & Sendable>: ViewModifier {
    let pictures: RowPictures<ID>
    @Environment(\.pose) private var pose
    @Environment(\.displayScale) private var scale
    @Environment(\.redactionReasons) private var redaction
    @State private var prefetch = RowPrefetch()

    func body(content: Content) -> some View {
        if pictures.ids.isEmpty {
            content
        } else {
            content
                .onScrollTargetVisibilityChange(idType: ID.self, threshold: 0.5) { ids in
                    guard let first = pictures.ids.firstIndex(where: ids.contains),
                          let last = pictures.ids.lastIndex(where: ids.contains) else { return }
                    let visible = first...last
                    guard visible != prefetch.visibleTiles else { return }
                    prefetch.visibleTiles = visible
                    update()
                }
                .onScrollVisibilityChange(threshold: 0.01) { shows in
                    prefetch.showing = shows
                    update()
                }
                // Neither the row nor its scroll position has to change on return.
                .onAppear { update() }
                .onReturnFromBackground { update() }
                .onChange(of: pictures) { update() }
                .onChange(of: pose) { update() }
                .onDisappear { prefetch.stop() }
        }
    }

    private func update() {
        guard !redaction.isGhost else { return }
        prefetch.update(pictures, pose: pose, scale: scale)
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
