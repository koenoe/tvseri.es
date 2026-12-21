import SwiftUI

/// The static between channels (the web's `zap`): scan lines that flash in
/// at 85% and fade out over 300 ms on the web's ease-out, each time the
/// channel changes, never on arrival. Reduce Motion: none; the caption
/// still says which channel is on.
struct ChannelZap: View {
    /// The channel on: each change flashes once
    let channel: Int

    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    var body: some View {
        if !reduceMotion {
            ScanLines()
                .keyframeAnimator(initialValue: 0.0, trigger: channel) { lines, opacity in
                    lines.opacity(opacity)
                } keyframes: { _ in
                    MoveKeyframe(0.85)
                    LinearKeyframe(0, duration: 0.3, timingCurve: .bezier(startControlPoint: UnitPoint(x: 0.23, y: 1), endControlPoint: UnitPoint(x: 0.32, y: 1)))
                }
                // The remote changes channel inside `withAnimation` (its pill
                // glides), and an animated change never starts the keyframes
                .transaction { $0.animation = nil }
                .allowsHitTesting(false)
                .accessibilityHidden(true)
        }
    }
}

/// The web's `repeating-linear-gradient`: 2 pt of white/13, 2 pt of black/18,
/// up from the screen's foot (`0deg`)
private struct ScanLines: View {
    var body: some View {
        Canvas { context, size in
            var white = Path(), black = Path()
            for y in stride(from: size.height, to: 0, by: -4) {
                white.addRect(CGRect(x: 0, y: y - 2, width: size.width, height: 2))
                black.addRect(CGRect(x: 0, y: y - 4, width: size.width, height: 2))
            }
            context.fill(white, with: .color(.white.opacity(0.13)))
            context.fill(black, with: .color(.black.opacity(0.18)))
        }
    }
}
