import SwiftUI

extension View {
    /// The web's loading pulse (`animate-ghost`): the whole block's opacity
    /// from 1 to 0.4 and back over 1.2 s, ease in-out, so every placeholder
    /// on screen pulses as one layer. With Reduce Motion it rests at full.
    func ghostPulse() -> some View {
        modifier(GhostPulse())
    }

    /// A loading state: the real components on placeholder answers, redacted,
    /// pulsing, untouchable and silent to VoiceOver.
    func placeholderState() -> some View {
        redacted(reason: .placeholder)
            .ghostPulse()
            .allowsHitTesting(false)
            .accessibilityHidden(true)
    }
}

private struct GhostPulse: ViewModifier {
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var dimmed = false

    func body(content: Content) -> some View {
        content
            .opacity(dimmed ? 0.4 : 1)
            .onAppear {
                guard !reduceMotion else { return }
                withAnimation(.easeInOut(duration: 1.2).repeatForever(autoreverses: true)) {
                    dimmed = true
                }
            }
    }
}
