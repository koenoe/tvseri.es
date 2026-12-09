import Core
import SwiftUI

/// Web `Overview` + `OverviewSlider` (`shows/Overview.tsx`, `shows/OverviewSlider.tsx`):
/// full-year `2 pt` miniature barcode of the phone's visible rows topped by a
/// draggable & tappable zoom window synced 1:1 with the horizontal quarter scroller.
struct ProfileStatsShowsOverviewSlider: View {
    let rows: [ProfileStats.ShowRow]
    let year: Int
    let viewportWidth: CGFloat
    let scrollOffsetX: CGFloat
    let maxScroll: CGFloat
    var onScrub: (CGFloat) -> Void
    var onTapJump: (CGFloat) -> Void
    var onScrubEnd: () -> Void
    var onStepQuarter: (Int) -> Void

    @State private var overviewWidth: CGFloat = 0
    @State private var activeGrabOffset: CGFloat? = nil
    @State private var isDragging = false

    var body: some View {
        let trackHeight = max(32, CGFloat(max(1, rows.count)) * 4 - 2)
        let stripHeight = max(44, trackHeight + 12)
        let scale = overviewWidth > 0 ? overviewWidth / CGFloat(StatsTimelineMath.phoneTrackWidth) : 0
        let windowWidth: CGFloat = scale > 0
            ? max(24, min(overviewWidth, max(1, viewportWidth) * scale))
            : 0
        let windowX: CGFloat = scale > 0
            ? max(0, min(overviewWidth - windowWidth, scrollOffsetX * scale))
            : 0

        ZStack(alignment: .leading) {
            MinimapBarcodeCanvas(rows: rows, trackHeight: trackHeight)
                .equatable()
                .frame(height: trackHeight)
                .padding(.vertical, Spacing.s6)

            if overviewWidth > 0, windowWidth > 0 {
                RoundedRectangle(cornerRadius: 6)
                    .fill(.white.opacity(isDragging ? 0.11 : 0.06))
                    .overlay {
                        RoundedRectangle(cornerRadius: 6)
                            .strokeBorder(Color.white, lineWidth: 1.5)
                    }
                    .frame(width: windowWidth, height: stripHeight)
                    .offset(x: windowX)
                    .allowsHitTesting(false)
            }
        }
        .frame(maxWidth: .infinity)
        .frame(height: stripHeight)
        .contentShape(.rect)
        .onGeometryChange(for: CGFloat.self) { $0.size.width } action: { width in
            if abs(overviewWidth - width) > 0.5 {
                overviewWidth = width
            }
        }
        .gesture(
            SpatialTapGesture()
                .onEnded { value in
                    guard overviewWidth > 0 else { return }
                    let targetLeft = value.location.x - windowWidth / 2
                    let targetScroll = CGFloat(
                        StatsTimelineMath.scrollForWindow(
                            left: Double(targetLeft),
                            overviewWidth: Double(overviewWidth),
                            maxScroll: Double(maxScroll)
                        )
                    )
                    onTapJump(targetScroll)
                }
        )
        .gesture(
            DragGesture(minimumDistance: 6, coordinateSpace: .local)
                .onChanged { value in
                    guard overviewWidth > 0 else { return }
                    if activeGrabOffset == nil {
                        // Let mostly-vertical touches continue scrolling the outer page.
                        guard abs(value.translation.width) >= abs(value.translation.height) else { return }
                        activeGrabOffset = CGFloat(
                            StatsTimelineMath.grabOffset(
                                pointerX: Double(value.startLocation.x),
                                windowLeft: Double(windowX),
                                windowWidth: Double(windowWidth)
                            )
                        )
                        isDragging = true
                    }
                    guard let grab = activeGrabOffset else { return }
                    let left = value.location.x - grab
                    let targetScroll = CGFloat(
                        StatsTimelineMath.scrollForWindow(
                            left: Double(left),
                            overviewWidth: Double(overviewWidth),
                            maxScroll: Double(maxScroll)
                        )
                    )
                    onScrub(targetScroll)
                }
                .onEnded { _ in
                    let wasDragging = activeGrabOffset != nil
                    activeGrabOffset = nil
                    isDragging = false
                    if wasDragging {
                        onScrubEnd()
                    }
                }
        )
        .accessibilityElement(children: .ignore)
        .accessibilityLabel("Weeks in view")
        .accessibilityValue(accessibleMonthsLabel)
        .accessibilityAdjustableAction { direction in
            switch direction {
            case .increment:
                onStepQuarter(1)
            case .decrement:
                onStepQuarter(-1)
            @unknown default:
                break
            }
        }
    }

    private var accessibleMonthsLabel: String {
        let weekPx = CGFloat(StatsTimelineMath.phoneWeekWidth)
        let fromWeek = Double(scrollOffsetX / weekPx)
        let toWeek = Double((scrollOffsetX + max(1, viewportWidth)) / weekPx)
        return StatsTimelineMath.monthsInView(fromWeek: fromWeek, toWeek: toWeek, year: year)
    }
}

private nonisolated struct MinimapBarcodeCanvas: View, Equatable {
    let rows: [ProfileStats.ShowRow]
    let trackHeight: CGFloat

    static func == (lhs: Self, rhs: Self) -> Bool {
        lhs.rows == rhs.rows && lhs.trackHeight == rhs.trackHeight
    }

    var body: some View {
        Canvas { context, size in
            let totalWeeks = CGFloat(StatsTimelineMath.weeksCount)
            let weekWidth = size.width / totalWeeks
            let rowPitch: CGFloat = 4
            let barHeight: CGFloat = 2
            let contentHeight = CGFloat(max(1, rows.count)) * rowPitch - 2
            let topOffset = max(0, (size.height - contentHeight) / 2)

            var spanPath = Path()
            var activePath = Path()
            var livePath = Path()

            for (rowIndex, row) in rows.enumerated() {
                let y = topOffset + CGFloat(rowIndex) * rowPitch
                let startWeek = max(0, min(StatsTimelineMath.weeksCount - 1, row.firstWeek))
                let endWeek = max(startWeek, min(StatsTimelineMath.weeksCount - 1, row.lastWeek)) + 1

                let spanX = CGFloat(startWeek) * weekWidth
                let spanW = max(weekWidth, CGFloat(endWeek - startWeek) * weekWidth)
                spanPath.addRoundedRect(
                    in: CGRect(x: spanX, y: y, width: spanW, height: barHeight),
                    cornerSize: CGSize(width: 1, height: 1)
                )

                for week in row.activeWeeks where week >= 0 && week < StatsTimelineMath.weeksCount {
                    let segX = CGFloat(week) * weekWidth
                    let segW = max(1, weekWidth)
                    activePath.addRoundedRect(
                        in: CGRect(x: segX, y: y, width: segW, height: barHeight),
                        cornerSize: CGSize(width: 1, height: 1)
                    )
                }

                if row.status == .stillWatching {
                    let liveX = max(0, min(size.width - 3, CGFloat(endWeek) * weekWidth - 3))
                    livePath.addRoundedRect(
                        in: CGRect(x: liveX, y: y, width: 3, height: barHeight),
                        cornerSize: CGSize(width: 1, height: 1)
                    )
                }
            }

            context.fill(spanPath, with: .color(.white.opacity(0.22)))
            context.fill(activePath, with: .color(.white.opacity(0.75)))
            context.fill(livePath, with: .color(Color.cyan))
        }
        .accessibilityHidden(true)
    }
}
