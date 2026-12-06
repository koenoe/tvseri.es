import SwiftUI

/// Two panes that meet at the fold open wide: the leading one ends at the
/// fold band and the trailing one starts after it, so nothing sits in the
/// band over the hinge (HIG Designing for iPhone Duo). Closed and held tall
/// the panes stack. One view tree in every pose: `FoldPanesLayout` places the
/// same two children side by side or stacked, so folding keeps their state
/// and the system animates the change. Put it at the page margin; the split
/// comes from the window (`WindowLayout.leadingPane`), never from measuring
/// itself.
struct FoldPanes<Leading: View, Trailing: View>: View {
    var stackSpacing: CGFloat = Spacing.s24
    @ViewBuilder let leading: Leading
    @ViewBuilder let trailing: Trailing

    @Environment(\.leadingPane) private var leadingPane

    var body: some View {
        FoldPanesLayout(split: leadingPane, stackSpacing: stackSpacing) {
            VStack(alignment: .leading, spacing: 0) { leading }
            VStack(alignment: .leading, spacing: 0) { trailing }
        }
    }
}

/// Side by side when `split` is set (the leading pane `split` wide, the fold
/// band, then the trailing pane), stacked otherwise. Both top-leading.
struct FoldPanesLayout: Layout {
    /// The leading pane's width, or `nil` to stack.
    var split: CGFloat?
    var stackSpacing: CGFloat

    func sizeThatFits(proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) -> CGSize {
        guard let leading = subviews.first else { return .zero }
        let trailing = subviews.dropFirst().first
        // An unbounded proposal (a scroll axis, a probe) is no width to fill
        // (as Swiftfin's ImageContentColumnsLayout resolves it).
        let proposed = proposal.width.flatMap { $0.isFinite ? $0 : nil }
        if let split {
            let width = proposed ?? split + Spacing.foldGap + (trailing?.sizeThatFits(.unspecified).width ?? 0)
            let leadingSize = leading.sizeThatFits(ProposedViewSize(width: split, height: proposal.height))
            let trailingSize = trailing?.sizeThatFits(ProposedViewSize(width: trailingWidth(in: width, split: split), height: proposal.height)) ?? .zero
            return CGSize(width: width, height: max(leadingSize.height, trailingSize.height))
        }
        let leadingSize = leading.sizeThatFits(ProposedViewSize(width: proposed, height: nil))
        let trailingSize = trailing?.sizeThatFits(ProposedViewSize(width: proposed, height: nil)) ?? .zero
        let gap = trailingSize.height > 0 ? stackSpacing : 0
        return CGSize(width: proposed ?? max(leadingSize.width, trailingSize.width), height: leadingSize.height + gap + trailingSize.height)
    }

    func placeSubviews(in bounds: CGRect, proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) {
        guard let leading = subviews.first else { return }
        let trailing = subviews.dropFirst().first
        if let split {
            leading.place(at: bounds.origin, anchor: .topLeading, proposal: ProposedViewSize(width: split, height: proposal.height))
            trailing?.place(
                at: CGPoint(x: bounds.minX + split + Spacing.foldGap, y: bounds.minY),
                anchor: .topLeading,
                proposal: ProposedViewSize(width: trailingWidth(in: bounds.width, split: split), height: proposal.height)
            )
            return
        }
        let width = ProposedViewSize(width: bounds.width, height: nil)
        let leadingHeight = leading.sizeThatFits(width).height
        let trailingHeight = trailing?.sizeThatFits(width).height ?? 0
        let gap = trailingHeight > 0 ? stackSpacing : 0
        leading.place(at: bounds.origin, anchor: .topLeading, proposal: width)
        trailing?.place(at: CGPoint(x: bounds.minX, y: bounds.minY + leadingHeight + gap), anchor: .topLeading, proposal: width)
    }

    private func trailingWidth(in width: CGFloat, split: CGFloat) -> CGFloat {
        max(0, width - split - Spacing.foldGap)
    }
}
