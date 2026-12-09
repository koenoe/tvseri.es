import Artwork
import SwiftUI

/// A hero card's sharp art under the card shade: Up next, the borrowed
/// pick and a member's Watching now. `CardGlass` bakes the same recipe.
struct CardBackdrop: View {
    let art: CardArt
    let size: CGSize

    @Environment(\.kitWide) private var kitWide

    var body: some View {
        ZStack {
            WebGlass.cardShadeInk
            if art.picture.isEmpty {
                Color(ink: art.color)
            } else {
                Picture(art.picture, .hero, slot: .card)
            }
        }
        .frame(width: size.width, height: size.height)
        .modifier(MutedArt(muted: art.muted))
        .clipped()
        .overlay {
            WebCardHeroShade(size: size, kitWide: kitWide)
        }
    }
}

/// The borrowed pick's muted art: black/15 over it, then 70% saturation.
private struct MutedArt: ViewModifier {
    let muted: Bool

    func body(content: Content) -> some View {
        if muted {
            content
                .overlay { Color.black.opacity(CardGlass.mutedDim) }
                .saturation(CardGlass.mutedSaturation)
        } else {
            content
        }
    }
}
