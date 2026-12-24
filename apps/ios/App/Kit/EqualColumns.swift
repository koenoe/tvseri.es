import SwiftUI

/// Items side by side in equal columns, as a CSS `grid-cols-N`: each gets
/// an equal share of the width. Its ideal width is what the widest item
/// needs in every column, so `ViewThatFits` moves on to its next layout
/// as soon as one label would no longer fit its share.
///
/// `.vertical`: one under the other, each as wide as the widest needs and as
/// tall as the tallest.
struct EqualColumns: Layout {
    var axis = Axis.horizontal
    var spacing: CGFloat

    func sizeThatFits(proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) -> CGSize {
        guard !subviews.isEmpty else { return .zero }
        let count = CGFloat(subviews.count)
        let gaps = spacing * (count - 1)
        let ideals = subviews.map { $0.sizeThatFits(.unspecified) }
        let widest = ideals.map(\.width).max() ?? 0
        switch axis {
        case .horizontal:
            let width = proposal.width ?? widest * count + gaps
            let column = (width - gaps) / count
            let height = subviews.map { $0.sizeThatFits(ProposedViewSize(width: column, height: nil)).height }.max() ?? 0
            return CGSize(width: width, height: height)
        case .vertical:
            let tallest = ideals.map(\.height).max() ?? 0
            return CGSize(width: min(widest, proposal.width ?? widest), height: tallest * count + gaps)
        }
    }

    func placeSubviews(in bounds: CGRect, proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) {
        guard !subviews.isEmpty else { return }
        let count = CGFloat(subviews.count)
        let gaps = spacing * (count - 1)
        let cell = switch axis {
        case .horizontal: CGSize(width: (bounds.width - gaps) / count, height: bounds.height)
        case .vertical: CGSize(width: bounds.width, height: (bounds.height - gaps) / count)
        }
        for (index, subview) in subviews.enumerated() {
            let along = CGFloat(index)
            let origin = switch axis {
            case .horizontal: CGPoint(x: bounds.minX + along * (cell.width + spacing), y: bounds.minY)
            case .vertical: CGPoint(x: bounds.minX, y: bounds.minY + along * (cell.height + spacing))
            }
            subview.place(at: CGPoint(x: origin.x, y: origin.y + cell.height / 2), anchor: .leading, proposal: ProposedViewSize(cell))
        }
    }
}
