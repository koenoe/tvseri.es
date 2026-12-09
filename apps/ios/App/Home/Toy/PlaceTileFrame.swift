import SwiftUI

/// Where are they set?'s tile frame: the width it's offered, at a fixed
/// height open wide (the map's, so the two panes match) or 16:9 stacked
/// (the web's phone `aspect-video`). A layout, not `aspectRatio(nil, …)`:
/// a nil ratio takes the content's ideal ratio, which drew the tile narrower
/// than its pane and left a band of empty card beside it.
struct PlaceTileFrame: ViewModifier {
    /// The tile's height open wide; `nil` stacks it at 16:9.
    let height: CGFloat?

    func body(content: Content) -> some View {
        Frame(height: height) { content }
    }

    private struct Frame: Layout {
        let height: CGFloat?

        func sizeThatFits(proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) -> CGSize {
            // An unbounded or missing width (a probe) is no width to fill.
            let width = proposal.width.flatMap { $0.isFinite ? $0 : nil } ?? 0
            return CGSize(width: width, height: height ?? width * 9 / 16)
        }

        func placeSubviews(in bounds: CGRect, proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) {
            for subview in subviews {
                subview.place(at: bounds.origin, anchor: .topLeading, proposal: ProposedViewSize(bounds.size))
            }
        }
    }
}
