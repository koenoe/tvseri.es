import SwiftUI

/// The web's `radial-gradient(<rx> <ry> at <x> <y>, colour α, colour 0
/// <fade>%)`: one colour from `strength` at the centre to nothing `fade`
/// of the way out along an ellipse with radii `radii`, centred at `centre`
/// in its box. A genre's glow and a network's wash.
struct EllipseGlow: View {
    let colour: Color
    let strength: Double
    /// 0–1 of the way out.
    let fade: Double
    let radii: CGSize
    let centre: CGPoint

    var body: some View {
        let gradient = Gradient(stops: [
            .init(color: colour.opacity(strength), location: 0),
            .init(color: colour.opacity(0), location: max(0.01, fade)),
        ])
        Rectangle()
            .fill(RadialGradient(gradient: gradient, center: .center, startRadius: 0, endRadius: max(1, radii.width)))
            .frame(width: radii.width * 2, height: radii.width * 2)
            .scaleEffect(x: 1, y: radii.height / max(1, radii.width))
            .position(centre)
            .allowsHitTesting(false)
            .accessibilityHidden(true)
    }
}
