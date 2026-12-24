import Artwork
import SwiftUI

/// The series hero (`HeroShade`, show) on its ink, blurred 14 pt: what the
/// web's `PANEL_GLASS` frosts. Baked once per picture, hero size and window
/// shape, drawn at the hero's size with the ink running on below it, so a
/// panel anywhere under the hero (`PanelGlass`) shows its own part.
struct HeroGlass: View {
    let hero: PanelGlass.Backdrop
    /// How far down the ink must reach (the panel's foot, with room to blur).
    let cover: CGFloat

    @Environment(\.windowSize) private var window
    @Environment(\.displayScale) private var displayScale
    @Environment(\.glassBlur) private var blur

    var body: some View {
        let plan = Self.plan(hero, window: window, displayScale: displayScale, blur: blur)
        VStack(spacing: 0) {
            BakedGlassImage(key: plan.key, fades: plan.fades, make: plan.make)
                .frame(width: plan.size.width, height: plan.size.height)
            Color(ink: hero.color)
                .frame(width: plan.size.width, height: max(0, cover - plan.size.height))
        }
    }

    /// What to bake for `hero` and how: shared with `prewarmHeroGlass`.
    struct Plan {
        let key: GlassBake.Key
        let size: CGSize
        /// The hero's art is still loading, so the bake fades in with it.
        let fades: Bool
        let make: @Sendable () async -> GlassBake.Made?
    }

    static func plan(_ hero: PanelGlass.Backdrop, window: CGSize, displayScale: CGFloat, blur: GlassBake.Blur) -> Plan {
        let recipe = HeroShadeRecipe(.show, height: hero.height, window: window)
        let size = bakeSize(width: hero.frame.width, height: hero.height, recipe: recipe)
        let addresses = addresses(hero, pose: Pose(window), displayScale: displayScale)
        return Plan(
            key: key(hero, recipe: recipe, size: size, blur: blur),
            size: size,
            fades: addresses.sharp.map { !ArtworkCache.isInMemory($0, slot: .hero) } ?? false,
            make: make(hero, recipe: recipe, width: size.width, addresses: addresses, displayScale: displayScale, blur: blur)
        )
    }

    /// Below the ambient's foot the hero is its ink: three blur radii of it
    /// are baked, so the foot blurs into ink as it does live.
    nonisolated static let inkPad = 3 * PanelGlass.blurRadius

    nonisolated static func bakeSize(width: CGFloat, height: CGFloat, recipe: HeroShadeRecipe) -> CGSize {
        CGSize(width: width, height: height + recipe.reach + inkPad)
    }

    nonisolated static func key(_ hero: PanelGlass.Backdrop, recipe: HeroShadeRecipe, size: CGSize, blur: GlassBake.Blur) -> GlassBake.Key {
        GlassBake.Key(
            source: hero.backdrop.isEmpty ? hero.color : hero.backdrop,
            recipe: "hero.v1.\(hero.color).h\(Int(hero.height.rounded())).side\(Int((recipe.sideStrength * 1000).rounded()))",
            size: size,
            blur: blur
        )
    }

    /// The sharp art's and the ambient's addresses, as `HeroShade` asks.
    static func addresses(_ hero: PanelGlass.Backdrop, pose: Pose, displayScale: CGFloat) -> (sharp: URL?, ambient: URL?) {
        (
            Picture.address(hero.backdrop, slot: .hero, pose: pose, displayScale: displayScale),
            Picture.address(HeroShade.ambientSource(hero.backdrop), slot: .ambient, pose: pose, displayScale: displayScale)
        )
    }

    /// The bake's work: both decodes `HeroShade` already holds, then `bake`.
    nonisolated static func make(
        _ hero: PanelGlass.Backdrop,
        recipe: HeroShadeRecipe,
        width: CGFloat,
        addresses: (sharp: URL?, ambient: URL?),
        displayScale: CGFloat,
        blur: GlassBake.Blur
    ) -> @Sendable () async -> GlassBake.Made? {
        let sharpAddress = addresses.sharp
        let ambientAddress = addresses.ambient
        return {
            async let sharp = decoded(sharpAddress, slot: .hero, scale: displayScale)
            async let ambient = decoded(ambientAddress, slot: .ambient, scale: displayScale)
            let pictures = await (sharp, ambient)
            // A picture that didn't load isn't baked as missing.
            if sharpAddress != nil, pictures.0 == nil { return nil }
            // Without its glow it's drawn as `HeroShade` stands then, not kept.
            let isWhole = ambientAddress == nil || pictures.1 != nil
            return bake(hero, recipe: recipe, width: width, sharp: pictures.0, ambient: pictures.1, blur: blur)
                .map { GlassBake.Made(image: $0, isWhole: isWhole) }
        }
    }

    private nonisolated static func decoded(_ address: URL?, slot: DecodeSlot, scale: CGFloat) async -> CGImage? {
        guard let address else { return nil }
        return await ArtworkCache.decoded(address, slot: slot, displayScale: scale)
    }

    /// `HeroShade`'s layers on the ink, as `PanelGlass` drew them live: the
    /// ambient (1.18× and faded into the ink), the sharp art through its
    /// mask, the header and side tints; then 14 pt, edges fading to clear.
    nonisolated static func bake(
        _ hero: PanelGlass.Backdrop,
        recipe: HeroShadeRecipe,
        width: CGFloat,
        sharp: CGImage?,
        ambient: CGImage?,
        blur: GlassBake.Blur
    ) -> CGImage? {
        let height = hero.height
        let box = height + recipe.reach
        // Twice the pad drawn, one kept: the kept rows blur into more ink.
        let drawn = CGSize(width: width, height: box + 2 * inkPad)
        guard width >= 1, height >= 1 else { return nil }
        let ink = GlassDrawing.ink(hero.color)
        let half = GlassDrawing.halfInk(hero.color)
        let boxRect = CGRect(x: 0, y: 0, width: width, height: box)
        let artRect = CGRect(x: 0, y: 0, width: width, height: height)
        guard let source = GlassBake.draw(drawn, scale: blur.scale, { context in
            context.setFillColor(ink)
            context.fill(CGRect(origin: .zero, size: drawn))
            if let ambient {
                let grown = boxRect.insetBy(dx: -width * 0.09, dy: -box * 0.09)
                context.saveGState()
                context.clip(to: boxRect)
                GlassDrawing.filling(context, ambient, in: grown)
                context.restoreGState()
            }
            GlassDrawing.linear(
                context,
                [
                    .init(alpha: 0, at: max(0, (height - recipe.fadeAbove) / box)),
                    .init(alpha: 0.55, at: (height + recipe.fadeBelow) / box),
                    .init(alpha: 1, at: 1),
                ],
                color: ink, in: boxRect, from: .top, to: .bottom
            )
            if let sharp {
                // The art through its mask: kept where the gradient is opaque.
                context.beginTransparencyLayer(auxiliaryInfo: nil)
                GlassDrawing.filling(context, sharp, in: artRect)
                context.saveGState()
                context.setBlendMode(.destinationIn)
                GlassDrawing.linear(context, stops(recipe.mask), color: CGColor(gray: 0, alpha: 1), in: artRect, from: .top, to: .bottom)
                context.restoreGState()
                context.endTransparencyLayer()
            }
            GlassDrawing.linear(
                context,
                [
                    .init(alpha: 0.5, at: 0),
                    .init(alpha: 0.3, at: recipe.headerMid / box),
                    .init(alpha: 0, at: recipe.headerEnd / box),
                ],
                color: half, in: boxRect, from: .top, to: .bottom
            )
            if recipe.sideStrength > 0 {
                let side = recipe.side.map { GlassDrawing.Stop(alpha: $0.alpha * recipe.sideStrength, at: $0.at) }
                GlassDrawing.linear(context, side, color: ink, in: boxRect, from: .leading, to: .trailing)
            }
        }) else { return nil }
        guard let blurred = GlassBake.blurred(source, radius: PanelGlass.blurRadius, over: nil, blur: blur) else { return nil }
        let kept = CGRect(x: 0, y: 0, width: blurred.width, height: Int(((box + inkPad) * blur.scale).rounded()))
        return blurred.cropping(to: kept)
    }

    private nonisolated static func stops(_ stops: HeroShadeRecipe.Stops) -> [GlassDrawing.Stop] {
        stops.map { GlassDrawing.Stop(alpha: $0.alpha, at: $0.at) }
    }
}
