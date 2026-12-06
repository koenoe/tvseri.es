import SwiftUI

/// The one solid white capsule a screen may have (TOKENS.md §5, lg 44): an
/// ink label on white, white/88 pressed, white/20 with a white/60 label when
/// disabled.
struct PrimaryCapsule: ButtonStyle {
    @Environment(\.isEnabled) private var isEnabled
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @ScaledMetric(relativeTo: .subheadline) private var height: CGFloat = 44

    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .kitFont(.bodySm, weight: .medium)
            .lineLimit(1)
            .foregroundStyle(isEnabled ? Color(.ink) : .white.opacity(0.6))
            .padding(.horizontal, Spacing.s20)
            .frame(maxWidth: .infinity, minHeight: height)
            .background(fill(pressed: configuration.isPressed), in: .capsule)
            .contentShape(.capsule)
            .scaleEffect(configuration.isPressed && !reduceMotion ? 0.96 : 1)
            .animation(.snappy(duration: 0.15), value: configuration.isPressed)
    }

    private func fill(pressed: Bool) -> Color {
        guard isEnabled else { return .white.opacity(0.2) }
        return pressed ? .white.opacity(0.88) : .white
    }
}

extension ButtonStyle where Self == PrimaryCapsule {
    static var primaryCapsule: PrimaryCapsule { PrimaryCapsule() }
}
