import SwiftUI

/// A layout that is a frame per child for the width it gets (Discover's
/// grids): it takes that width, and the height its frames reach.
nonisolated protocol FramesLayout: Layout where Cache == Void {
    func frames(_ width: CGFloat, _ subviews: Subviews) -> [CGRect]
}

nonisolated extension FramesLayout {
    func sizeThatFits(proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) -> CGSize {
        let width = proposal.width ?? 0
        return CGSize(width: width, height: frames(width, subviews).map(\.maxY).max() ?? 0)
    }

    func placeSubviews(in bounds: CGRect, proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) {
        for (subview, frame) in zip(subviews, frames(bounds.width, subviews)) {
            subview.place(
                at: CGPoint(x: bounds.minX + frame.minX, y: bounds.minY + frame.minY),
                proposal: ProposedViewSize(frame.size)
            )
        }
    }
}
