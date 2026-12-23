import SwiftUI

/// A round step in content: up and down a list, more and fewer (What's on's
/// channels, What to binge's episodes a night). Outlined as the web's icon
/// buttons, with a 44 pt target whatever its size; at 30% when there's no
/// further to go.
struct StepCircle: ButtonStyle {
    let diameter: CGFloat

    @Environment(\.isEnabled) private var isEnabled
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    func makeBody(configuration: Configuration) -> some View {
        let reach = max(0, (44 - diameter) / 2)
        configuration.label
            .foregroundStyle(.white.opacity(configuration.isPressed ? 1 : 0.8))
            .frame(width: diameter, height: diameter)
            .background(.white.opacity(configuration.isPressed ? 0.14 : 0.05), in: .circle)
            .overlay(Circle().strokeBorder(.white.opacity(configuration.isPressed ? 0.45 : 0.2), lineWidth: 1))
            .padding(reach)
            .contentShape(.circle)
            .padding(-reach)
            .opacity(isEnabled ? 1 : 0.3)
            .scaleEffect(configuration.isPressed && !reduceMotion ? 0.96 : 1)
            .animation(.snappy(duration: 0.15), value: configuration.isPressed)
    }
}

extension ButtonStyle where Self == StepCircle {
    static func stepCircle(_ diameter: CGFloat) -> StepCircle {
        StepCircle(diameter: diameter)
    }
}
