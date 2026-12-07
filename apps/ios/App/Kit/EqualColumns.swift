import SwiftUI

/// Items side by side in equal columns, as a CSS `grid-cols-N`: each gets
/// an equal share of the width. Its ideal width is what the widest item
/// needs in every column, so `ViewThatFits` moves on to its next layout
/// as soon as one label would no longer fit its share.
struct EqualColumns: Layout {
    var spacing: CGFloat

    func sizeThatFits(proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) -> CGSize {
        guard !subviews.isEmpty else { return .zero }
        let gaps = spacing * CGFloat(subviews.count - 1)
        let ideals = subviews.map { $0.sizeThatFits(.unspecified) }
        let width = proposal.width ?? (ideals.map(\.width).max() ?? 0) * CGFloat(subviews.count) + gaps
        let column = (width - gaps) / CGFloat(subviews.count)
        let height = subviews.map { $0.sizeThatFits(ProposedViewSize(width: column, height: nil)).height }.max() ?? 0
        return CGSize(width: width, height: height)
    }

    func placeSubviews(in bounds: CGRect, proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) {
        guard !subviews.isEmpty else { return }
        let column = (bounds.width - spacing * CGFloat(subviews.count - 1)) / CGFloat(subviews.count)
        for (index, subview) in subviews.enumerated() {
            let x = bounds.minX + CGFloat(index) * (column + spacing)
            subview.place(at: CGPoint(x: x, y: bounds.midY), anchor: .leading, proposal: ProposedViewSize(width: column, height: bounds.height))
        }
    }
}
