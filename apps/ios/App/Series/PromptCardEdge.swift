import SwiftUI

/// The Seen-before card's edge, as the web's `CARD` shadow: a drop shadow
/// (0 14 34 -12, black/55) and a 1 pt white/10 ring, both outside the
/// card's shape as CSS paints a box-shadow, so neither darkens nor lines the
/// glass, and the ring reads the same over any art.
struct PromptCardEdge: View {
    let shape: RoundedRectangle

    var body: some View {
        ZStack {
            // The shadow's shape: the card 12 in on every side (the -12
            // spread), 14 down, blurred by half the 34 blur (a sigma).
            Rectangle()
                .fill(.black.opacity(0.55))
                .clipShape(RoundedRectangle(cornerRadius: max(0, shape.cornerSize.width - 12)))
                .padding(12)
                .offset(y: 14)
                .blur(radius: 17)
            // The ring: a 1 pt line just outside the card's edge.
            RoundedRectangle(cornerRadius: shape.cornerSize.width + 1)
                .strokeBorder(.white.opacity(0.1), lineWidth: 1)
                .padding(-1)
        }
        .mask {
            // Only outside the card.
            ZStack {
                Rectangle().padding(-80)
                shape.blendMode(.destinationOut)
            }
            .compositingGroup()
        }
        .allowsHitTesting(false)
        .accessibilityHidden(true)
    }
}
