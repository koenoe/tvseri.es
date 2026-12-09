import SwiftUI

/// Web `BAR_GLASS` / `GlassPill` frosted surface tokens (`apps/web/src/components/ui/glass/glass.ts`,
/// `GlassPill.tsx`, and `UpNextArt.tsx`). Replaces Apple `.glassEffect(.regular)` on dark content
/// hero cards so frosted bars/pills keep web's deep smoky blur and razor-thin top-only specular
/// edge without milky UIKit luminance boost or all-around white borders.
enum WebGlass {
    /// Exact web `UpNextArt` / `HeroArt` backdrop shade ink (`rgb(22, 27, 29)`).
    static let cardShadeInk = Color(.sRGB, red: 22 / 255, green: 27 / 255, blue: 29 / 255)
    /// Web `BAR_GLASS`: `bg-white/[0.03]`
    static let barTintOpacity: Double = 0.03
    /// Web `GlassPill`: `bg-white/5`
    static let pillTintOpacity: Double = 0.05
    /// Web `GLASS`: `backdrop-blur-[12px]`
    static let blurRadius: CGFloat = 12
}

/// Web `GLASS` surface chrome (tint + top-only 14 pt inner sheen + top-only specular hairline),
/// usable standalone on dark surfaces (`HOME_LANE`) or layered over an aligned blurred backdrop.
struct WebGlassChrome<S: InsettableShape>: View {
    let shape: S
    var tintOpacity: Double = WebGlass.barTintOpacity
    var includeDropShadow = true

    var body: some View {
        ZStack {
            shape.fill(.white.opacity(tintOpacity))

            VStack(spacing: 0) {
                LinearGradient(
                    colors: [.white.opacity(0.03), .clear],
                    startPoint: .top,
                    endPoint: .bottom
                )
                .frame(height: 14)
                Spacer(minLength: 0)
            }

            shape.strokeBorder(
                LinearGradient(
                    stops: [
                        .init(color: .white.opacity(0.14), location: 0),
                        .init(color: .white.opacity(0.06), location: 0.22),
                        .init(color: .white.opacity(0.015), location: 0.55),
                        .init(color: .clear, location: 1),
                    ],
                    startPoint: .top,
                    endPoint: .bottom
                ),
                lineWidth: 0.5
            )
        }
        .clipShape(shape)
        .shadow(
            color: includeDropShadow ? .black.opacity(0.14) : .clear,
            radius: includeDropShadow ? 8 : 0,
            y: includeDropShadow ? 5 : 0
        )
        .allowsHitTesting(false)
        .accessibilityHidden(true)
    }
}

/// Blurs an opaque aligned card backdrop (`blur(radius: 12, opaque: true)`) behind a bar or pill
/// in the enclosing card's named coordinate space and tops it with `WebGlassChrome`.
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
                .blur(radius: WebGlass.blurRadius, opaque: true)
                .offset(x: -local.minX, y: -local.minY)
        }
        .overlay {
            WebGlassChrome(shape: shape, tintOpacity: tintOpacity, includeDropShadow: false)
        }
        .clipShape(shape)
        .shadow(color: .black.opacity(0.14), radius: 8, y: 5)
        .allowsHitTesting(false)
        .accessibilityHidden(true)
    }
}
