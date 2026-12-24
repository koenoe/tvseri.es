import SwiftUI

extension Pose {
    /// A series panel's sides: 28 and 24 in the inspector, 24 held tall, 20 closed.
    func panelInsets(inInspector: Bool) -> EdgeInsets {
        let side = inInspector || self == .tall ? Spacing.s24 : Spacing.s20
        return EdgeInsets(top: 0, leading: inInspector ? Spacing.s24 + Spacing.s4 : side, bottom: 0, trailing: side)
    }
}

extension View {
    /// Scrolling this body raises the closed card it sits in to its full height.
    /// `onScrolled` hears every crossing of `threshold`, there and back.
    func expandsClosedCard(past threshold: CGFloat = 12, onScrolled: ((Bool) -> Void)? = nil) -> some View {
        modifier(ExpandsClosedCard(threshold: threshold, onScrolled: onScrolled))
    }
}

private struct ExpandsClosedCard: ViewModifier {
    let threshold: CGFloat
    let onScrolled: ((Bool) -> Void)?

    @Environment(\.closedCardDrag) private var closedCardDrag

    func body(content: Content) -> some View {
        content.onScrollGeometryChange(for: Bool.self) { [threshold] geometry in
            geometry.contentOffset.y + geometry.contentInsets.top > threshold
        } action: { _, scrolled in
            onScrolled?(scrolled)
            if scrolled {
                closedCardDrag?.onExpand?()
            }
        }
    }
}
