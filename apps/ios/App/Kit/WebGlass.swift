import SwiftUI

/// Web `BAR_GLASS` / `GlassPill` frosted surface tokens (`apps/web/src/components/ui/glass/glass.ts`,
/// `GlassPill.tsx`, and `UpNextArt.tsx`). Replaces Apple `.glassEffect(.regular)` on dark content
/// hero cards so frosted bars/pills keep web's deep smoky blur and top-lit specular edge without
/// milky UIKit luminance boost or all-around white borders.
enum WebGlass {
    /// Exact web `UpNextArt` / `HeroArt` backdrop shade ink (`rgb(22, 27, 29)`).
    static let cardShadeInk = Color(.sRGB, red: 22 / 255, green: 27 / 255, blue: 29 / 255)
    /// Web `BAR_GLASS`: `bg-white/[0.03]`
    static let barTintOpacity: Double = 0.03
    /// Web `GlassPill` / compact card pill: `bg-white/[0.06]`
    static let pillTintOpacity: Double = 0.06
    /// Web `GLASS`: `backdrop-blur-[12px]`
    static let blurRadius: CGFloat = 12
}

/// Web `GLASS` surface chrome (tint + top inner sheen + top-lit specular hairline),
/// usable standalone on dark surfaces (`HOME_LANE`) or layered over an aligned blurred backdrop.
struct WebGlassChrome<S: InsettableShape>: View {
    let shape: S
    var tintOpacity: Double = WebGlass.barTintOpacity
    var includeDropShadow = true

    var body: some View {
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
            .shadow(
                color: includeDropShadow ? .black.opacity(0.16) : .clear,
                radius: includeDropShadow ? 10 : 0,
                y: includeDropShadow ? 6 : 0
            )
            .allowsHitTesting(false)
            .accessibilityHidden(true)
    }
}

/// Blurs the aligned card backdrop (`blur(radius: 12)`) behind a bar or pill inside
/// the enclosing coordinate space and layers `WebGlassChrome` on top.
struct WebBackdropGlass<S: InsettableShape, Backdrop: View>: View {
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

/// Web `UpNextArt` / `HeroArt` backdrop gradient scrim (`rgb(22, 27, 29)`):
/// shared by `UpNextCardView`, `ProfileOwnerUpNextSection`, and `ProfileVisitorWatchingNowSection`.
struct WebCardHeroShade: View {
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
