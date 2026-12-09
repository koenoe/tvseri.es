import Artwork
import SwiftUI
@testable import tvseries

/// The glass as it was drawn live before the bakes (ios/review-9dec), kept
/// only as the reference the baked glass is held to
/// (`GlassBakeSnapshotTests`). Not used by the app.
enum LiveGlassReference {
    /// The old `WebBackdropGlass`: the card's backdrop blurred 12 pt every frame.
    struct BackdropGlass<S: InsettableShape, Backdrop: View>: View {
        let shape: S
        let tintOpacity: Double
        let cardSize: CGSize
        let coordinateSpace: String
        @ViewBuilder let backdrop: () -> Backdrop

        var body: some View {
            GeometryReader { proxy in
                let local = proxy.frame(in: .named(coordinateSpace))
                backdrop()
                    .frame(width: cardSize.width, height: cardSize.height)
                    .blur(radius: WebGlass.blurRadius)
                    .offset(x: -local.minX, y: -local.minY)
            }
            .background(WebGlass.cardShadeInk)
            .overlay {
                WebGlassChrome(shape: shape, tintOpacity: tintOpacity, includeDropShadow: false)
            }
            .clipShape(shape)
            .shadow(color: .black.opacity(0.22), radius: 10, y: 6)
            .allowsHitTesting(false)
            .accessibilityHidden(true)
        }
    }

    /// The old card backdrops (`UpNextCardView.backdrop`, the pick's
    /// `pickBackdrop`) under the old shade.
    struct CardBackdrop: View {
        let art: CardArt
        let size: CGSize
        let kitWide: Bool

        var body: some View {
            let base = ZStack {
                WebGlass.cardShadeInk
                if !art.picture.isEmpty {
                    Picture(art.picture, .hero, slot: .card)
                } else {
                    Color(ink: art.color)
                }
            }
            .frame(width: size.width, height: size.height)
            if art.muted {
                base
                    .overlay { Color.black.opacity(0.15) }
                    .saturation(0.7)
                    .clipped()
                    .overlay { CardHeroShade(size: size, kitWide: kitWide) }
            } else {
                base
                    .clipped()
                    .overlay { CardHeroShade(size: size, kitWide: kitWide) }
            }
        }
    }

    /// The old `WebCardHeroShade`, fading to `.clear`.
    struct CardHeroShade: View {
        let size: CGSize
        let kitWide: Bool

        var body: some View {
            let shade = WebGlass.cardShadeInk
            if kitWide {
                ZStack {
                    LinearGradient(
                        stops: [
                            .init(color: shade.opacity(0.7), location: 0),
                            .init(color: shade.opacity(0.28), location: 0.5),
                            .init(color: .clear, location: 1),
                        ],
                        startPoint: .leading,
                        endPoint: .trailing
                    )
                    RadialGradient(
                        stops: [
                            .init(color: .clear, location: 0),
                            .init(color: shade.opacity(0.7), location: 1),
                        ],
                        center: .center,
                        startRadius: 80,
                        endRadius: max(size.width, size.height) * 0.65
                    )
                }
            } else {
                LinearGradient(
                    stops: [
                        .init(color: shade, location: 0),
                        .init(color: shade.opacity(0.5), location: 0.45),
                        .init(color: .clear, location: 1),
                    ],
                    startPoint: .bottom,
                    endPoint: .top
                )
            }
        }
    }

    /// The old `PanelGlass` under a hero: the hero redrawn and blurred 14 pt
    /// every frame.
    struct PanelGlass: ViewModifier {
        let shape: AnyShape

        @Environment(\.panelGlassBackdrop) private var backdrop

        func body(content: Content) -> some View {
            content.background {
                if let hero = backdrop, hero.frame.width > 0 {
                    GeometryReader { proxy in
                        let local = proxy.frame(in: .named(tvseries.PanelGlass.heroSpace))
                        let coverHeight = max(hero.frame.height, local.maxY - hero.frame.minY + 40)
                        ZStack(alignment: .top) {
                            Color(ink: hero.color)
                            HeroShade(kind: .show, backdrop: hero.backdrop, color: hero.color, height: hero.height)
                        }
                        .frame(width: hero.frame.width, height: coverHeight, alignment: .top)
                        .blur(radius: 14)
                        .offset(x: hero.frame.minX - local.minX, y: hero.frame.minY - local.minY)
                    }
                    .overlay(shape.fill(.white.opacity(0.09)))
                    .clipShape(shape)
                    .allowsHitTesting(false)
                    .accessibilityHidden(true)
                }
            }
        }
    }
}
