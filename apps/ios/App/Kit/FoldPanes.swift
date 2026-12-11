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
    /// Stack where the width given can't hold both panes this wide (a page
    /// in the Library's detail column, narrower than the window).
    var minimumPaneWidth: CGFloat?
    /// Side by side, the trailing pane is offered the leading pane's height,
    /// so text in it that can give way (a clamp of a few lines) fills the
    /// leading pane's height instead of leaving a void beside it.
    var trailingMatchesLeading = false
    @ViewBuilder let leading: Leading
    @ViewBuilder let trailing: Trailing

    @Environment(\.leadingPane) private var leadingPane

    var body: some View {
        FoldPanesLayout(
            split: leadingPane,
            stackSpacing: stackSpacing,
            minimumPaneWidth: minimumPaneWidth,
            trailingMatchesLeading: trailingMatchesLeading
        ) {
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
    /// When set, the panes also stack where the width they're given can't
    /// hold both this wide: `split` is the window's fold, and a column
    /// narrower than the window (the Library's detail beside its panel)
    /// would squeeze the trailing pane to nothing.
    var minimumPaneWidth: CGFloat?
    /// Side by side, the trailing pane is proposed the leading pane's height.
    var trailingMatchesLeading = false

    func sizeThatFits(proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) -> CGSize {
        guard let leading = subviews.first else { return .zero }
        let trailing = subviews.dropFirst().first
        // An unbounded proposal (a scroll axis, a probe) is no width to fill
        // (as Swiftfin's ImageContentColumnsLayout resolves it).
        let proposed = proposal.width.flatMap { $0.isFinite ? $0 : nil }
        if let split = resolvedSplit(in: proposed) {
            let width = proposed ?? split + Spacing.foldGap + (trailing?.sizeThatFits(.unspecified).width ?? 0)
            let leadingSize = leading.sizeThatFits(ProposedViewSize(width: split, height: proposal.height))
            let trailingSize = trailing?.sizeThatFits(trailingProposal(width: trailingWidth(in: width, split: split), leading: leadingSize, proposal: proposal)) ?? .zero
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
        if let split = resolvedSplit(in: bounds.width) {
            let leadingProposal = ProposedViewSize(width: split, height: proposal.height)
            leading.place(at: bounds.origin, anchor: .topLeading, proposal: leadingProposal)
            trailing?.place(
                at: CGPoint(x: bounds.minX + split + Spacing.foldGap, y: bounds.minY),
                anchor: .topLeading,
                proposal: trailingProposal(
                    width: trailingWidth(in: bounds.width, split: split),
                    leading: trailingMatchesLeading ? leading.sizeThatFits(leadingProposal) : .zero,
                    proposal: proposal
                )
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

    /// `split` when the panes go side by side in `width` (`nil`: no width
    /// to fill, so the window's split stands).
    func resolvedSplit(in width: CGFloat?) -> CGFloat? {
        guard let split else { return nil }
        guard let minimumPaneWidth, let width else { return split }
        let fits = split >= minimumPaneWidth && trailingWidth(in: width, split: split) >= minimumPaneWidth
        return fits ? split : nil
    }

    private func trailingProposal(width: CGFloat, leading: CGSize, proposal: ProposedViewSize) -> ProposedViewSize {
        ProposedViewSize(width: width, height: trailingMatchesLeading ? leading.height : proposal.height)
    }

    private func trailingWidth(in width: CGFloat, split: CGFloat) -> CGFloat {
        max(0, width - split - Spacing.foldGap)
    }
}
