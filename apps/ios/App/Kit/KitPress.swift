import SwiftUI

extension View {
    /// The kit's press: a little smaller under the finger, with nothing of
    /// its own drawn. Reduce Motion: no scale.
    func kitPress(_ isPressed: Bool, scale: CGFloat = 0.96, animation: Animation = .snappy(duration: 0.15)) -> some View {
        modifier(KitPress(isPressed: isPressed, scale: scale, animation: animation))
    }

    /// A 44 pt target above and below a look `height` tall, without taking
    /// the room for it.
    func hitReach(from height: CGFloat) -> some View {
        let reach = max(0, (44 - height) / 2)
        return padding(.vertical, reach)
            .contentShape(.rect)
            .padding(.vertical, -reach)
    }
}

private struct KitPress: ViewModifier {
    let isPressed: Bool
    let scale: CGFloat
    let animation: Animation

    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    func body(content: Content) -> some View {
        content
            .scaleEffect(isPressed && !reduceMotion ? scale : 1)
            .animation(animation, value: isPressed)
    }
}
