import SwiftUI

extension View {
    /// Analytical rounded-rect drop shadow placed behind artwork (`shadowPath`)
    /// instead of an offscreen alpha-mask blur pass over decoded images.
    /// `backing` is the black plate's opacity, for a poster drawn see-through.
    func posterDropShadow(
        cornerRadius: CGFloat,
        opacity: Double = 0.6,
        radius: CGFloat = 8,
        x: CGFloat = 0,
        y: CGFloat = 4,
        backing: Double = 1
    ) -> some View {
        modifier(PosterDropShadow(
            cornerRadius: cornerRadius,
            opacity: opacity,
            radius: radius,
            x: x,
            y: y,
            backing: backing
        ))
    }
}

/// The plate and its shadow behind a poster. A ghost poster (a placeholder
/// answer) draws neither: its white/5 showed the black plate through, a
/// black hole with a shadow among the ghost blocks (owner, 11 Dec).
private struct PosterDropShadow: ViewModifier {
    let cornerRadius: CGFloat
    let opacity: Double
    let radius: CGFloat
    let x: CGFloat
    let y: CGFloat
    let backing: Double

    @Environment(\.redactionReasons) private var redactionReasons

    func body(content: Content) -> some View {
        content.background {
            // Only the background comes and goes, once, when the answer
            // lands; the poster keeps its identity.
            if !redactionReasons.contains(.placeholder) {
                RoundedRectangle(cornerRadius: cornerRadius)
                    .fill(.black.opacity(backing))
                    .shadow(color: .black.opacity(opacity), radius: radius, x: x, y: y)
                    .allowsHitTesting(false)
            }
        }
    }
}
