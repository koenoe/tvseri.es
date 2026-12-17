import SwiftUI

/// Finish setting up's × (spec §1.9): a 28 disc whose `close` glyph (14,
/// 2.2 stroke) rests at white/40 with no fill, pressed white/80 on a
/// white/8 disc at .96, the colour over 140 ms; a 44 hit, 8 out each side.
struct SetupCloseButton: View {
    let label: String
    let action: () -> Void

    var body: some View {
        Button(action: action) {
            GlyphIcon(glyph: .close16, size: 14)
                .frame(width: 28, height: 28)
        }
        .buttonStyle(SetupCloseStyle())
        .accessibilityLabel(Text(verbatim: label))
    }
}

private struct SetupCloseStyle: ButtonStyle {
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    func makeBody(configuration: Configuration) -> some View {
        let pressed = configuration.isPressed
        configuration.label
            .foregroundStyle(.white.opacity(pressed ? 0.8 : 0.4))
            .background(.white.opacity(pressed ? 0.08 : 0), in: .circle)
            .scaleEffect(pressed && !reduceMotion ? 0.96 : 1)
            .animation(.timingCurve(0.23, 1, 0.32, 1, duration: 0.14), value: pressed)
            .padding(8)
            .contentShape(.circle)
            .padding(-8)
    }
}

extension AnyTransition {
    /// The setup card leaving and coming back (spec §1.9): out at .97 and
    /// fading, 140 ms; back rising 8, 240 ms; Reduce Motion crossfades
    /// (160 ms out, 220 ms in). What's under it moves with the close's
    /// own `move`.
    static func setupCard(reduceMotion: Bool) -> AnyTransition {
        let ease = { (duration: Double) in Animation.timingCurve(0.23, 1, 0.32, 1, duration: duration) }
        if reduceMotion {
            return .asymmetric(insertion: .opacity.animation(ease(0.22)), removal: .opacity.animation(ease(0.16)))
        }
        return .asymmetric(
            insertion: .opacity.combined(with: .offset(y: 8)).animation(ease(0.24)),
            removal: .opacity.combined(with: .scale(scale: 0.97)).animation(ease(0.14))
        )
    }
}
