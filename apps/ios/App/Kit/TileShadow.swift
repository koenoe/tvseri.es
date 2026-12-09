import SwiftUI

/// The web's soft tile shadow (`tile.css`: 0 10 15 −3 and 0 4 6 −4, black/10)
/// under a rounded tile, as a picture baked once per size, radius and scale
/// and drawn behind the tile. Two live `.shadow`s on a poster blurred its
/// alpha offscreen twice on every frame it moved; the baked one is a plain
/// bitmap. It draws what those two drew under an opaque tile: the second
/// shadow falls from the tile and the first shadow together, as the stacked
/// modifiers did.
enum TileShadow {
    /// Past the tile on every side: the deeper shadow's reach (7.5 blur,
    /// 10 down) plus the second's (3 blur, 4 down) on top, rounded up.
    static let reach: CGFloat = 40

    private struct Key: Hashable {
        let size: CGSize
        let radius: CGFloat
        let scale: CGFloat

        func hash(into hasher: inout Hasher) {
            hasher.combine(size.width)
            hasher.combine(size.height)
            hasher.combine(radius)
            hasher.combine(scale)
        }
    }

    private static var baked: [Key: Image] = [:]

    /// The shadow for a tile of `size`, `reach` larger on every side, so it
    /// sits centred behind the tile.
    static func image(size: CGSize, radius: CGFloat, scale: CGFloat) -> Image {
        let key = Key(size: size, radius: radius, scale: scale)
        if let image = baked[key] { return image }
        let renderer = ImageRenderer(content: Bake(size: size, radius: radius))
        renderer.scale = scale
        renderer.isOpaque = false
        // Half-float, not 8-bit: the two shadows are faint (a tenth black
        // each), and composited in 8 bits they came out two levels darker
        // than the live pair along the tile's sides.
        renderer.colorMode = .extendedLinear
        let image = Image(uiImage: renderer.uiImage ?? UIImage())
        baked[key] = image
        return image
    }

    /// The two shadows without the tile: each casts from a tile moved far off
    /// the canvas, offset back by the same distance, so only the shadow lands.
    private struct Bake: View {
        let size: CGSize
        let radius: CGFloat

        private static let away: CGFloat = 4000
        private static let color = Color.black.opacity(0.1)

        var body: some View {
            ZStack {
                // The second shadow, cast by the tile with its first shadow.
                tile
                    .shadow(color: Self.color, radius: 7.5, y: 10)
                    .offset(x: -Self.away)
                    .shadow(color: Self.color, radius: 3, x: Self.away, y: 4)
                // The first shadow, over it, as the tile's own drew.
                tile
                    .offset(x: -Self.away)
                    .shadow(color: Self.color, radius: 7.5, x: Self.away, y: 10)
            }
            .frame(width: size.width + 2 * TileShadow.reach, height: size.height + 2 * TileShadow.reach)
        }

        private var tile: some View {
            RoundedRectangle(cornerRadius: radius)
                .fill(.black)
                .frame(width: size.width, height: size.height)
        }
    }
}

extension View {
    /// The web's soft tile shadow under this tile of `size`, drawn from one
    /// baked picture; `shows` is false while the tile has no opaque art (its
    /// loading frame), where the live shadow fell on almost nothing.
    func tileShadow(size: CGSize, radius: CGFloat, shows: Bool) -> some View {
        modifier(TileShadowBackground(size: size, radius: radius, shows: shows))
    }
}

private struct TileShadowBackground: ViewModifier {
    let size: CGSize
    let radius: CGFloat
    let shows: Bool

    @Environment(\.displayScale) private var displayScale

    func body(content: Content) -> some View {
        content.background {
            TileShadow.image(size: size, radius: radius, scale: displayScale)
                .opacity(shows ? 1 : 0)
                .allowsHitTesting(false)
                .accessibilityHidden(true)
        }
    }
}
