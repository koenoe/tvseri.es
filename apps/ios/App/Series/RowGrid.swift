import SwiftUI

/// The web's CSS grid in row flow, never backfilled (`tileLayout.ts`,
/// `INFORMATION_GRID`), as one Layout so a pose change re-lays the same
/// views instead of swapping trees: `columns` per row, every cell in a row
/// taking the row's tallest height. Open wide (`split`, the leading pane's
/// width) half the columns sit on each display, the fold band between
/// them. A child can span the row (`.gridSpan(.row)`) or stand two rows
/// tall in the first column (`.gridSpan(.tall)`: Focus 2 × 2 beside two
/// tiles).
struct RowGrid: Layout {
    var columns: Int
    /// The leading pane's width open wide; nil: columns share the width.
    var split: CGFloat?
    var columnGap: CGFloat
    var rowGap: CGFloat
    /// When `true` (default), every cell in a row takes the row's tallest height
    /// (CSS `align-items: stretch`). Set `false` (`align-items: start`) so cells
    /// hug their own height when one expands inline (e.g. Watch history's date panel).
    var equalHeight: Bool = true

    enum Span: Equatable {
        case cell, row, tall
    }

    struct SpanKey: LayoutValueKey {
        static let defaultValue = Span.cell
    }

    func sizeThatFits(proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) -> CGSize {
        let width = proposal.width.flatMap { $0.isFinite ? $0 : nil } ?? 0
        let height = arrange(width: width, subviews: subviews).height
        return CGSize(width: width, height: height)
    }

    func placeSubviews(in bounds: CGRect, proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) {
        for placement in arrange(width: bounds.width, subviews: subviews).placements {
            subviews[placement.index].place(
                at: CGPoint(x: bounds.minX + placement.frame.minX, y: bounds.minY + placement.frame.minY),
                anchor: .topLeading,
                proposal: ProposedViewSize(placement.frame.size)
            )
        }
    }

    private struct Placement {
        let index: Int
        let frame: CGRect
    }

    /// Each column's x and width: equal columns, or half on each side of
    /// the fold band open wide.
    private func columnFrames(width: CGFloat) -> [(x: CGFloat, width: CGFloat)] {
        let count = max(1, columns)
        if let split, count > 1 {
            let perPane = max(1, count / 2)
            let leading = (split - columnGap * CGFloat(perPane - 1)) / CGFloat(perPane)
            let trailingStart = split + Spacing.foldGap
            let trailingWidth = max(0, width - trailingStart)
            let trailing = (trailingWidth - columnGap * CGFloat(count - perPane - 1)) / CGFloat(max(1, count - perPane))
            return (0..<count).map { index in
                index < perPane
                    ? (CGFloat(index) * (leading + columnGap), leading)
                    : (trailingStart + CGFloat(index - perPane) * (trailing + columnGap), trailing)
            }
        }
        let column = (width - columnGap * CGFloat(count - 1)) / CGFloat(count)
        return (0..<count).map { (CGFloat($0) * (column + columnGap), column) }
    }

    private func arrange(width: CGFloat, subviews: Subviews) -> (placements: [Placement], height: CGFloat) {
        let frames = columnFrames(width: width)
        var placements: [Placement] = []
        var y: CGFloat = 0
        var row: [Int] = []
        var first = true

        func gap() -> CGFloat {
            defer { first = false }
            return first ? 0 : rowGap
        }

        func height(_ index: Int, width: CGFloat) -> CGFloat {
            subviews[index].sizeThatFits(ProposedViewSize(width: width, height: nil)).height
        }

        func flush() {
            guard !row.isEmpty else { return }
            y += gap()
            let heights = row.enumerated().map { height($0.element, width: frames[$0.offset].width) }
            let rowHeight = heights.max() ?? 0
            for (column, index) in row.enumerated() {
                let cellHeight = equalHeight ? rowHeight : heights[column]
                placements.append(Placement(index: index, frame: CGRect(x: frames[column].x, y: y, width: frames[column].width, height: cellHeight)))
            }
            y += rowHeight
            row = []
        }

        var index = 0
        while index < subviews.count {
            let span = subviews[index][SpanKey.self]
            if span == .row || frames.count == 1 {
                flush()
                y += gap()
                let size = height(index, width: width)
                placements.append(Placement(index: index, frame: CGRect(x: 0, y: y, width: width, height: size)))
                y += size
                index += 1
            } else if span == .tall, frames.count > 1, index + 2 < subviews.count {
                // Two rows tall in the first column, the next two cells
                // stacked beside it, all three ending on one line.
                flush()
                y += gap()
                let side = frames[1]
                let upper = height(index + 1, width: side.width)
                let lower = height(index + 2, width: side.width)
                let total = upper + rowGap + lower
                placements.append(Placement(index: index, frame: CGRect(x: frames[0].x, y: y, width: frames[0].width, height: total)))
                placements.append(Placement(index: index + 1, frame: CGRect(x: side.x, y: y, width: side.width, height: upper)))
                placements.append(Placement(index: index + 2, frame: CGRect(x: side.x, y: y + upper + rowGap, width: side.width, height: lower)))
                y += total
                index += 3
            } else {
                row.append(index)
                if row.count == frames.count { flush() }
                index += 1
            }
        }
        flush()
        return (placements, y)
    }
}

extension View {
    /// How the child sits in a `RowGrid`.
    func gridSpan(_ span: RowGrid.Span) -> some View {
        layoutValue(key: RowGrid.SpanKey.self, value: span)
    }
}
