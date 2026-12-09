import SwiftUI

/// Single persistent gliding highlight pill (`apple-design` + web `fillGlide.ts`):
/// children report their visual bounds via `glidingPillTarget(id:)` and the
/// container draws ONE persistent shape underneath that interpolates frame and
/// offset smoothly without unmounting, opacity cross-fading, or double-stacking.
private struct GlidingPillFillModifier<ID: Hashable & Sendable, FillShape: Shape>: ViewModifier {
    let selection: ID
    let shape: FillShape
    let fill: Color
    let animation: Animation?

    func body(content: Content) -> some View {
        content
            .backgroundPreferenceValue(GlidingPillBoundsKey<ID>.self) { anchors in
                GeometryReader { proxy in
                    if let anchor = anchors[selection] {
                        let rect = proxy[anchor]
                        shape
                            .fill(fill)
                            .frame(width: rect.width, height: rect.height)
                            .offset(x: rect.minX, y: rect.minY)
                            .animation(animation, value: selection)
                    }
                }
                .allowsHitTesting(false)
                .accessibilityHidden(true)
            }
    }
}

private nonisolated struct GlidingPillBoundsKey<ID: Hashable & Sendable>: PreferenceKey {
    static var defaultValue: [ID: Anchor<CGRect>] { [:] }

    static func reduce(value: inout [ID: Anchor<CGRect>], nextValue: () -> [ID: Anchor<CGRect>]) {
        value.merge(nextValue(), uniquingKeysWith: { _, new in new })
    }
}

extension View {
    /// Marks a control's visual frame (inside any `44 pt` hit-target padding) as
    /// a destination for `glidingPillFill`.
    func glidingPillTarget<ID: Hashable & Sendable>(id: ID) -> some View {
        anchorPreference(key: GlidingPillBoundsKey<ID>.self, value: .bounds) { [id: $0] }
    }

    /// Draws one persistent gliding fill behind whichever descendant registered
    /// `selection` via `glidingPillTarget(id:)`.
    func glidingPillFill<ID: Hashable & Sendable, FillShape: Shape>(
        selection: ID,
        shape: FillShape,
        fill: Color,
        animation: Animation?
    ) -> some View {
        modifier(GlidingPillFillModifier(selection: selection, shape: shape, fill: fill, animation: animation))
    }
}
