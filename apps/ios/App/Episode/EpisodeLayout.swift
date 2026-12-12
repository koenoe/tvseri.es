import SwiftUI

/// The episode sheet's two parts, the facts and the credits box, in one
/// layout for every pose, so folding keeps the credits' scroll and roll:
/// - open wide (`split` set) the facts sit at the foot of the left display,
///   `split` wide, as the web's `mt-auto` column, and the credits box runs
///   the right display's full height after the fold band;
/// - closed and held tall the facts start `lead` down (the still's room) and
///   the credits box takes the height left under them, `gap` below (the
///   web's below-lg `flex-1`). The lead is what gives first: it shrinks to
///   keep the box at `minCredits` before anything falls back.
///
/// Its ideal height is what it needs with no lead and the box at
/// `minCredits`, so a `ViewThatFits` falls back to one scroller only when
/// the facts themselves outgrow the sheet (long titles at accessibility
/// sizes).
struct EpisodeLayout: Layout {
    /// The facts' width open wide; `nil` stacks.
    var split: CGFloat?
    /// Stacked, the room above the facts when the sheet has it.
    var lead: CGFloat
    var gap: CGFloat
    var minCredits: CGFloat

    func sizeThatFits(proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) -> CGSize {
        guard subviews.count == 2 else { return proposal.replacingUnspecifiedDimensions() }
        let facts = subviews[0].sizeThatFits(ProposedViewSize(width: split ?? proposal.width, height: nil))
        let needed = split == nil ? facts.height + gap + minCredits : max(facts.height, minCredits)
        return CGSize(width: proposal.width ?? facts.width, height: max(proposal.height ?? 0, needed))
    }

    func placeSubviews(in bounds: CGRect, proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) {
        guard subviews.count == 2 else { return }
        let facts = subviews[0]
        let credits = subviews[1]
        if let split {
            let naturalHeight = facts.sizeThatFits(ProposedViewSize(width: split, height: nil)).height
            let height = min(bounds.height, naturalHeight)
            facts.place(at: CGPoint(x: bounds.minX, y: bounds.maxY - height), anchor: .topLeading, proposal: ProposedViewSize(width: split, height: height))
            credits.place(
                at: CGPoint(x: bounds.minX + split + Spacing.foldGap, y: bounds.minY),
                anchor: .topLeading,
                proposal: ProposedViewSize(width: max(0, bounds.width - split - Spacing.foldGap), height: bounds.height)
            )
            return
        }
        let height = facts.sizeThatFits(ProposedViewSize(width: bounds.width, height: nil)).height
        let top = min(lead, max(0, bounds.height - height - gap - minCredits))
        facts.place(at: CGPoint(x: bounds.minX, y: bounds.minY + top), anchor: .topLeading, proposal: ProposedViewSize(width: bounds.width, height: height))
        credits.place(
            at: CGPoint(x: bounds.minX, y: bounds.minY + top + height + gap),
            anchor: .topLeading,
            proposal: ProposedViewSize(width: bounds.width, height: max(0, bounds.height - top - height - gap))
        )
    }
}
