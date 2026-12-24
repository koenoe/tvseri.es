import SwiftUI

/// Web `BAR_GLASS` / `GlassPill` frosted surface tokens (`apps/web/src/components/ui/glass/glass.ts`,
/// `GlassPill.tsx`, and `UpNextArt.tsx`). Replaces Apple `.glassEffect(.regular)` on dark content
/// hero cards so frosted bars/pills keep web's deep smoky blur and top-lit specular edge without
/// milky UIKit luminance boost or all-around white borders.
enum WebGlass {
    /// Exact web `UpNextArt` / `HeroArt` backdrop shade ink (`rgb(22, 27, 29)`),
    /// the bakes' `cardShadeCGColor`.
    static let cardShadeInk = Color(cgColor: cardShadeCGColor)
    /// Web `BAR_GLASS`: `bg-white/[0.03]`
    static let barTintOpacity: Double = 0.03
    /// Web `GlassPill` / compact card pill: `bg-white/[0.06]`
    static let pillTintOpacity: Double = 0.06
    /// Web `GLASS`: `backdrop-blur-[12px]`
    nonisolated static let blurRadius: CGFloat = 12
    /// The card shade for the bakes, off the main actor.
    nonisolated static var cardShadeCGColor: CGColor {
        CGColor(srgbRed: 22 / 255, green: 27 / 255, blue: 29 / 255, alpha: 1)
    }
}

/// Web `GLASS` surface chrome (tint + top inner sheen + top-lit specular hairline),
/// usable standalone on dark surfaces (`HOME_LANE`) or layered over an aligned blurred backdrop.
struct WebGlassChrome<S: InsettableShape>: View {
    let shape: S
    var tintOpacity: Double = WebGlass.barTintOpacity
    var includeDropShadow = true

    var body: some View {
        Group {
            // Without one, no shadow at all: a clear one is still drawn
            // offscreen. Each place always or never has it.
            if includeDropShadow {
                surface.shadow(color: .black.opacity(0.16), radius: 10, y: 6)
            } else {
                surface
            }
        }
        .allowsHitTesting(false)
        .accessibilityHidden(true)
    }

    private var surface: some View {
        shape.fill(.white.opacity(tintOpacity))
            .overlay {
                shape.fill(
                    LinearGradient(
                        stops: [
                            .init(color: .white.opacity(0.06), location: 0),
                            .init(color: .clear, location: 0.35),
                        ],
                        startPoint: .top,
                        endPoint: .bottom
                    )
                )
            }
            .clipShape(shape)
            .overlay {
                shape.strokeBorder(
                    LinearGradient(
                        stops: [
                            .init(color: .white.opacity(0.16), location: 0),
                            .init(color: .white.opacity(0.06), location: 0.5),
                            .init(color: .white.opacity(0.04), location: 1),
                        ],
                        startPoint: .top,
                        endPoint: .bottom
                    ),
                    lineWidth: 0.75
                )
            }
    }
}

/// A bar or pill of frosted glass over a card's art: the card's backdrop
/// blurred 12 pt, baked once per picture and card size (`CardGlass`) and
/// shown aligned to the card inside the enclosing coordinate space, under
/// `WebGlassChrome`.
struct WebBackdropGlass<S: InsettableShape>: View {
    let shape: S
    let tintOpacity: Double
    let art: CardArt
    let cardSize: CGSize
    let coordinateSpace: String

    var body: some View {
        GeometryReader { proxy in
            let local = proxy.frame(in: .named(coordinateSpace))
            CardGlass(art: art, size: cardSize, pane: local)
        }
        .background(Color(cgColor: art.ink))
        .overlay {
            WebGlassChrome(shape: shape, tintOpacity: tintOpacity, includeDropShadow: false)
        }
        .clipShape(shape)
        // The glass is opaque, so its shadow is its shape's: drawn from the
        // shape alone rather than from the composited pane.
        .background {
            shape.fill(Color(cgColor: art.ink))
                .shadow(color: .black.opacity(0.22), radius: 10, y: 6)
        }
        .allowsHitTesting(false)
        .accessibilityHidden(true)
    }
}

/// Web `UpNextArt` / `HeroArt` backdrop gradient scrim (`rgb(22, 27, 29)`),
/// drawn from `CardShade` like the glass bakes.
struct WebCardHeroShade: View {
    let size: CGSize
    let kitWide: Bool

    var body: some View {
        let shade = WebGlass.cardShadeInk
        let layers = CardShade.layers(size: size, kitWide: kitWide)
        ZStack {
            ForEach(layers.indices, id: \.self) { index in
                switch layers[index] {
                case let .linear(stops, from, to):
                    LinearGradient(stops: Self.stops(stops, shade), startPoint: from, endPoint: to)
                case let .radial(stops, startRadius, endRadius):
                    RadialGradient(stops: Self.stops(stops, shade), center: .center, startRadius: startRadius, endRadius: endRadius)
                }
            }
        }
    }

    private static func stops(_ stops: [GlassDrawing.Stop], _ shade: Color) -> [Gradient.Stop] {
        stops.map { .init(color: shade.opacity($0.alpha), location: $0.at) }
    }
}
