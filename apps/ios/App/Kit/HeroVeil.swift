import Artwork
import SwiftUI

/// What lets `HeroShade`'s sharp art dissolve into the ambient with no mask:
/// the ambient again, over the bare art, through an alpha baked into a copy
/// of its small bitmap (`HeroShadeRecipe.veilAlpha`), then the ink at
/// `veilInk`. A `mask` would draw the art offscreen on every frame (each
/// scroll, each Spotlight drag); this is two plain layers.
///
/// The copy is 300 px wide like the ambient's decode, kept in the pictures'
/// memory cache (`GlassBake`) per picture, kind and box. When the ambient is
/// in memory and the copy isn't, it's made on the spot, a fraction of a
/// millisecond, because a frame without it would show the art fading into
/// the flat ink. Until the ambient has loaded, the art fades into the ink
/// alone (`bareVeil`), which is what the page shows behind the hero.
struct HeroVeil: View {
    /// The ambient's source (`HeroShade.ambientSource`).
    let ambient: String
    let recipe: HeroShadeRecipe
    let ink: HeroInk

    @Environment(\.pose) private var pose
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    /// The last copy shown, so a picture the cache lets go of stays veiled.
    @State private var held: CGImage?

    var body: some View {
        GeometryReader { proxy in
            let address = Picture.address(ambient, slot: .ambient, pose: pose, displayScale: 1)
            let key = address.map { Self.key($0, recipe: recipe, width: proxy.size.width) }
            let veil = key.flatMap { Self.veil($0, address: address, recipe: recipe, width: proxy.size.width) } ?? held
            layers(veil)
                .task(id: key) { await load(key, address: address, width: proxy.size.width) }
        }
        .frame(height: recipe.height)
        .clipped()
        .allowsHitTesting(false)
    }

    @ViewBuilder private func layers(_ veil: CGImage?) -> some View {
        // Worked out here, not in the ink layer, which a drag re-runs.
        let veilInk = recipe.veilInkStops
        let bare = recipe.bareVeil
        if let veil {
            ZStack(alignment: .top) {
                // Placed exactly as `HeroShade` places the ambient
                // (`RemoteImage`'s fill, then `AmbientPlacement`).
                Color.clear
                    .overlay {
                        Image(decorative: veil, scale: 1)
                            .resizable()
                            .aspectRatio(contentMode: .fill)
                    }
                    .clipped()
                    .modifier(AmbientPlacement(box: recipe.box))
                HeroInkLayer(ink: ink) { ink in
                    HeroShade.gradient(veilInk) { ink.color.opacity($0) }
                }
                .frame(height: recipe.height)
            }
            .frame(height: recipe.height, alignment: .top)
        } else {
            HeroInkLayer(ink: ink) { ink in
                HeroShade.gradient(bare) { ink.color.opacity($0) }
            }
        }
    }

    /// Holds the copy for this box, or waits for the ambient to load and
    /// then fades the copy in with it (`RemoteImage`'s fade).
    private func load(_ key: GlassBake.Key?, address: URL?, width: CGFloat) async {
        guard let key, let address else { return }
        if let ready = Self.veil(key, address: address, recipe: recipe, width: width) {
            if held !== ready { held = ready }
            return
        }
        let recipe = recipe
        let made = await GlassBake.bake(key) {
            guard let ambient = await ArtworkCache.decoded(address, slot: .ambient, displayScale: 1) else { return nil }
            return Self.bake(ambient, recipe: recipe, width: width)
        }
        guard let made, !Task.isCancelled else { return }
        withAnimation(reduceMotion ? nil : Self.fade) { held = made }
    }

    /// The copy for `key`: cached, or made now from the ambient in memory.
    private static func veil(_ key: GlassBake.Key, address: URL?, recipe: HeroShadeRecipe, width: CGFloat) -> CGImage? {
        if let cached = GlassBake.cached(key) { return cached }
        guard let address, let ambient = ArtworkCache.inMemory(address, slot: .ambient),
              let made = bake(ambient, recipe: recipe, width: width)
        else { return nil }
        ArtworkCache.storeMade(made, forKey: key.cacheKey)
        return made
    }

    nonisolated static func key(_ address: URL, recipe: HeroShadeRecipe, width: CGFloat) -> GlassBake.Key {
        GlassBake.Key(
            source: address.absoluteString,
            recipe: "veil.v1.\(recipe.kind).h\(Int(recipe.height.rounded()))",
            size: CGSize(width: width, height: recipe.box),
            blur: GlassBake.blur
        )
    }

    /// The ambient's bitmap with each row's alpha set to `veilAlpha` where
    /// that row lands on screen: filled into the box `width` × `box`, then
    /// grown 1.18× about its middle (`AmbientPlacement`).
    nonisolated static func bake(_ ambient: CGImage, recipe: HeroShadeRecipe, width: CGFloat) -> CGImage? {
        let size = CGSize(width: ambient.width, height: ambient.height)
        guard size.width > 0, size.height > 0, width > 0 else { return nil }
        let box = recipe.box
        let fill = max(width / size.width, box / size.height)
        let top = (box - size.height * fill) / 2
        return GlassBake.draw(size, scale: 1) { context in
            let rect = CGRect(origin: .zero, size: size)
            GlassDrawing.filling(context, ambient, in: rect)
            context.setBlendMode(.destinationIn)
            for row in 0..<ambient.height {
                let local = top + (CGFloat(row) + 0.5) * fill
                let y = box / 2 + (local - box / 2) * 1.18
                context.setFillColor(CGColor(gray: 0, alpha: recipe.veilAlpha(atArt: Double(y / recipe.height))))
                context.fill(CGRect(x: 0, y: CGFloat(row), width: size.width, height: 1))
            }
        }
    }

    /// `RemoteImage`'s fade: the web's `--ease-out` over 600 ms.
    private static var fade: Animation {
        .timingCurve(0.23, 1, 0.32, 1, duration: 0.6)
    }
}
