import SwiftUI

/// The heading, the slider and the wall in every pose: the slider beside the
/// heading where both fit on one line, else under the wall, at the thumb. A
/// layout rather than two trees, so a fold under a finger moves the slider
/// and never makes a new one.
struct BingeWallArrangement: Layout {
    /// The web's slider beside the heading.
    private static let sliderWidth: CGFloat = 380

    private struct Places {
        var head = CGRect.zero
        var slider = CGRect.zero
        var wall = CGRect.zero
    }

    private func places(_ width: CGFloat, _ subviews: Subviews) -> Places {
        let (head, slider, wall) = (subviews[0], subviews[1], subviews[2])
        let title = head.sizeThatFits(.unspecified)
        var places = Places()
        if title.width + Spacing.s40 + Self.sliderWidth <= width {
            let sliderSize = slider.sizeThatFits(ProposedViewSize(width: Self.sliderWidth, height: nil))
            let line = max(title.height, sliderSize.height)
            places.head = CGRect(x: 0, y: (line - title.height) / 2, width: title.width, height: title.height)
            places.slider = CGRect(x: width - Self.sliderWidth, y: (line - sliderSize.height) / 2, width: Self.sliderWidth, height: sliderSize.height)
            places.wall = CGRect(x: 0, y: line + Spacing.s12, width: width, height: height(of: wall, width))
        } else {
            places.head = CGRect(x: 0, y: 0, width: width, height: height(of: head, width))
            places.wall = CGRect(x: 0, y: places.head.maxY + Spacing.headGap, width: width, height: height(of: wall, width))
            places.slider = CGRect(x: 0, y: places.wall.maxY + Spacing.s12, width: width, height: height(of: slider, width))
        }
        return places
    }

    private func height(of view: LayoutSubview, _ width: CGFloat) -> CGFloat {
        view.sizeThatFits(ProposedViewSize(width: width, height: nil)).height
    }

    func sizeThatFits(proposal: ProposedViewSize, subviews: Subviews, cache _: inout ()) -> CGSize {
        let width = proposal.replacingUnspecifiedDimensions(by: CGSize(width: 336, height: 0)).width
        let places = places(width, subviews)
        return CGSize(width: width, height: max(places.wall.maxY, places.slider.maxY))
    }

    func placeSubviews(in bounds: CGRect, proposal _: ProposedViewSize, subviews: Subviews, cache _: inout ()) {
        let places = places(bounds.width, subviews)
        for (view, frame) in zip(subviews, [places.head, places.slider, places.wall]) {
            view.place(
                at: CGPoint(x: bounds.minX + frame.minX, y: bounds.minY + frame.minY),
                proposal: ProposedViewSize(frame.size)
            )
        }
    }
}
