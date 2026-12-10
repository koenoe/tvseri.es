import Artwork
import SwiftUI

/// The hero's pictures and what dissolves the sharp art into the ambient
/// with no mask: the ambient (the same backdrop blurred, under its ink
/// fade), the bare art over it, then the ambient again through an alpha
/// baked into a copy of its small bitmap (`HeroShadeRecipe.veilAlpha`) and
/// the ink at `veilInk`. A `mask` would draw the art offscreen on every
/// frame (each scroll, each Spotlight drag); these are plain layers.
///
/// The art never shows without its dissolve: until the copy is made, the
/// ground's own ink covers the art and the glow, and fades away once it is
/// (the pictures' 600 ms fade; none under Reduce Motion), as one picture.
/// The ambient is drawn only with its copy, so the glow never shows beside
/// an art that fades into the ink alone. An ambient that can't load leaves
/// the art fading into the ink alone (`bareVeil`), which is what the page
/// shows behind the hero.
///
/// The copy is 300 px wide like the ambient's decode, kept in the pictures'
/// memory cache (`GlassBake`) per picture, kind and box. When the ambient is
/// in memory and the copy isn't, it's made on the spot, a fraction of a
/// millisecond, so a page whose pictures are in memory draws on its first
/// frame; the Spotlight makes its slides' copies ahead (`prebake`).
struct HeroVeil: View {
    let backdrop: String
    let recipe: HeroShadeRecipe
    let ink: HeroInk
    /// The shade's layout height (the box when it lays out the glow's reach).
    let frameHeight: CGFloat

    @Environment(\.pose) private var pose
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    /// The last copy shown, so a picture the cache lets go of stays veiled.
    @State private var held: Held?
    /// The ambient that couldn't load, if one couldn't.
    @State private var missing: URL?

    var body: some View {
        GeometryReader { proxy in
            let width = proxy.size.width
            let address = Picture.address(HeroShade.ambientSource(backdrop), slot: .ambient, pose: pose, displayScale: 1)
            let key = address.map { Self.key($0, recipe: recipe, width: width) }
            let veil = key.flatMap { Self.veil($0, address: address, recipe: recipe, width: width) } ?? Self.kept(held, for: address)
            let covered = veil == nil && (address == nil ? false : missing != address)
            ZStack(alignment: .top) {
                ambient(drawn: veil != nil)
                Picture(backdrop, .hero)
                    .frame(height: recipe.height)
                    .frame(maxWidth: .infinity)
                    .clipped()
                // No picture (a cold placeholder): nothing to dissolve.
                if !backdrop.isEmpty {
                    layers(veil)
                        .frame(height: recipe.height, alignment: .top)
                        .clipped()
                }
                cover(covered)
            }
            .frame(width: width, height: frameHeight, alignment: .top)
            .task(id: key) { await load(key, address: address, width: width) }
        }
        .frame(height: frameHeight)
        .allowsHitTesting(false)
    }

    /// The ambient bitmap is pre-blurred, saturated (1.4x) and dimmed (0.62x)
    /// once inside `DecodeSlot.ambient`'s processor, so this layer renders as a
    /// plain cached `UIImage` with zero live `CAFilter` blur hitch on pop.
    /// Drawn with its copy, from memory, so it never fades in on its own.
    private func ambient(drawn: Bool) -> some View {
        let fade = recipe.fade
        return Group {
            if drawn {
                Picture(HeroShade.ambientSource(backdrop), .ambient)
            } else {
                Color.clear
            }
        }
        .modifier(AmbientPlacement(box: recipe.box))
        .overlay {
            HeroInkLayer(ink: ink) { ink in
                HeroShade.gradient(fade) { ink.color.opacity($0) }
            }
        }
        .clipped()
        .frame(height: frameHeight, alignment: .top)
    }

    @ViewBuilder private func layers(_ veil: CGImage?) -> some View {
        // Worked out here, not in the ink layer, which a drag re-runs.
        let veilInk = recipe.veilInkStops
        let bare = recipe.bareVeil
        if let veil {
            ZStack(alignment: .top) {
                // Placed exactly as the ambient (`RemoteImage`'s fill, then
                // `AmbientPlacement`).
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
        } else {
            HeroInkLayer(ink: ink) { ink in
                HeroShade.gradient(bare) { ink.color.opacity($0) }
            }
        }
    }

    /// The ground's ink over the art and the glow while the copy is made: a
    /// flat layer, removed once it has faded, so nothing draws offscreen.
    private func cover(_ shown: Bool) -> some View {
        ZStack {
            if shown {
                HeroInkLayer(ink: ink) { $0.color }
                    .frame(height: recipe.box)
                    // On at once (a hero whose picture changes in place
                    // never dips to the ink), off with the pictures' fade.
                    .transition(.asymmetric(insertion: .identity, removal: .opacity))
            }
        }
        .frame(maxHeight: .infinity, alignment: .top)
        .animation(reduceMotion ? nil : Self.fade, value: shown)
    }

    /// Holds the copy for this box, or waits for the ambient to load and
    /// makes it then; the cover's fade shows it.
    private func load(_ key: GlassBake.Key?, address: URL?, width: CGFloat) async {
        guard let key, let address, width > 0 else { return }
        if let ready = Self.veil(key, address: address, recipe: recipe, width: width) {
            if held?.image !== ready { held = Held(address: address, image: ready) }
            return
        }
        let made = await Self.make(key, address: address, recipe: recipe, width: width)
        guard !Task.isCancelled else { return }
        if let made {
            held = Held(address: address, image: made)
        } else {
            missing = address
        }
    }

    /// A copy and the ambient it was made from.
    struct Held {
        let address: URL
        let image: CGImage
    }

    /// The held copy, if it is `address`'s: never the last picture's veil
    /// over new art (the series hero keeps its shade from the tile's
    /// placeholder to the series, whose picture may differ).
    static func kept(_ held: Held?, for address: URL?) -> CGImage? {
        guard let held, held.address == address else { return nil }
        return held.image
    }

    /// Makes the copy for `backdrop` in a hero `width` wide ahead of its
    /// shade, so a Spotlight slide drawn later has it on its first frame.
    static func prebake(_ backdrop: String, recipe: HeroShadeRecipe, width: CGFloat, pose: Pose) async {
        guard width > 0,
              let address = Picture.address(HeroShade.ambientSource(backdrop), slot: .ambient, pose: pose, displayScale: 1)
        else { return }
        _ = await make(key(address, recipe: recipe, width: width), address: address, recipe: recipe, width: width)
    }

    /// The copy for `key`, made off the main thread once the ambient is in.
    private static func make(_ key: GlassBake.Key, address: URL, recipe: HeroShadeRecipe, width: CGFloat) async -> CGImage? {
        await GlassBake.bake(key) {
            guard let ambient = await ArtworkCache.decoded(address, slot: .ambient, displayScale: 1) else { return nil }
            return Self.bake(ambient, recipe: recipe, width: width)
        }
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
