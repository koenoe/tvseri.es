import Artwork
import Core
import CoreImage
import SwiftUI

/// A hero card's backdrop (`CardBackdrop`) blurred 12 pt, the web's `GLASS`
/// under `BAR_GLASS` and `GlassPill`: baked once per picture and card size,
/// shared by the card's bar and pill, drawn at the card's size.
struct CardGlass: View {
    let art: CardArt
    let size: CGSize
    /// The pane's frame in the card.
    let pane: CGRect

    @Environment(\.kitWide) private var kitWide
    @Environment(\.displayScale) private var displayScale
    @Environment(\.pose) private var pose
    @Environment(\.glassBlur) private var blur

    var body: some View {
        let address = Picture.address(art.picture, slot: .card, pose: pose, displayScale: displayScale)
        BakedGlassImage(
            key: Self.key(art, size: size, kitWide: kitWide, blur: blur),
            fades: address.map { !ArtworkCache.isInMemory($0, slot: .card) } ?? false,
            make: Self.make(art, size: size, kitWide: kitWide, address: address, displayScale: displayScale, blur: blur)
        )
        .frame(width: size.width, height: size.height)
        .offset(x: -pane.minX, y: -pane.minY)
    }

    /// The bake's work: the card's decode (never a second one), then `bake`.
    nonisolated static func make(
        _ art: CardArt,
        size: CGSize,
        kitWide: Bool,
        address: URL?,
        displayScale: CGFloat,
        blur: GlassBake.Blur
    ) -> @Sendable () async -> GlassBake.Made? {
        {
            let picture: CGImage? = if let address {
                await ArtworkCache.decoded(address, slot: .card, displayScale: displayScale)
            } else {
                nil
            }
            // A picture that didn't load isn't baked as missing: the next
            // appearance tries again.
            if address != nil, picture == nil { return nil }
            return bake(art, picture: picture, size: size, kitWide: kitWide, blur: blur).map { GlassBake.Made(image: $0) }
        }
    }

    /// The borrowed pick's dim and saturation (`CardBackdrop`).
    nonisolated static let mutedDim = 0.15
    nonisolated static let mutedSaturation = 0.7

    nonisolated static func key(_ art: CardArt, size: CGSize, kitWide: Bool, blur: GlassBake.Blur) -> GlassBake.Key {
        let recipe = if let scene = art.scene {
            "scene.v1.\(art.color).\(scene)"
        } else {
            "card.v1.\(kitWide ? "wide" : "phone")\(art.muted ? ".muted" : "")"
        }
        return GlassBake.Key(
            source: art.picture.isEmpty ? art.color : art.picture,
            recipe: recipe,
            size: size,
            blur: blur
        )
    }

    /// `CardBackdrop` blurred like the live glass: 12 pt over the shade ink.
    nonisolated static func bake(
        _ art: CardArt,
        picture: CGImage?,
        size: CGSize,
        kitWide: Bool,
        blur: GlassBake.Blur
    ) -> CGImage? {
        guard let source = source(art, picture: picture, size: size, kitWide: kitWide, blur: blur) else { return nil }
        return GlassBake.blurred(source, radius: WebGlass.blurRadius, over: art.ink, blur: blur)
    }

    /// `CardBackdrop` drawn as the bake sees it: the art, the pick's mute,
    /// then the shade.
    nonisolated static func source(
        _ art: CardArt,
        picture: CGImage?,
        size: CGSize,
        kitWide: Bool,
        blur: GlassBake.Blur
    ) -> CGImage? {
        guard size.width >= 1, size.height >= 1 else { return nil }
        let rect = CGRect(origin: .zero, size: size)
        if let scene = art.scene {
            return GlassBake.draw(size, scale: blur.scale) { context in
                draw(scene, picture: picture, ink: art.ink, context, in: rect)
            }
        }
        guard var base = GlassBake.draw(size, scale: blur.scale, { context in
            context.setFillColor(WebGlass.cardShadeCGColor)
            context.fill(rect)
            if let picture {
                GlassDrawing.filling(context, picture, in: rect)
            } else if art.picture.isEmpty {
                context.setFillColor(GlassDrawing.ink(art.color))
                context.fill(rect)
            }
            if art.muted {
                context.setFillColor(CGColor(gray: 0, alpha: mutedDim))
                context.fill(rect)
            }
        }) else { return nil }
        if art.muted, let muted = saturated(base, mutedSaturation, blur: blur) {
            base = muted
        }
        return GlassBake.draw(size, scale: blur.scale) { context in
            GlassDrawing.filling(context, base, in: rect)
            CardShade.draw(context, in: rect, kitWide: kitWide)
        }
    }

    /// `BingeCard`'s picture as it lies there at rest.
    private nonisolated static func draw(_ scene: CardArt.Scene, picture: CGImage?, ink: CGColor, _ context: CGContext, in rect: CGRect) {
        context.setFillColor(ink)
        context.fill(rect)
        if let picture {
            GlassDrawing.filling(context, picture, in: scene.picture)
            let foot = scene.picture.divided(atDistance: scene.picture.height * BingePicture.fade, from: .maxYEdge).slice
            GlassDrawing.linear(context, [.init(alpha: 1, at: 0), .init(alpha: 0, at: 1)], color: ink, in: foot, from: .bottom, to: .top)
        }
        for shade in scene.shades {
            GlassDrawing.linear(context, shade.stops, color: ink, in: rect, from: shade.from, to: shade.to)
        }
    }

    /// SwiftUI's `saturation(_:)`: the luminance-weighted colour matrix.
    private nonisolated static func saturated(_ image: CGImage, _ amount: Double, blur: GlassBake.Blur) -> CGImage? {
        let s = CGFloat(amount)
        let luma: (r: CGFloat, g: CGFloat, b: CGFloat) = (0.2126, 0.7152, 0.0722)
        let rest = 1 - s
        let filter = CIFilter(name: "CIColorMatrix")
        filter?.setValue(CIImage(cgImage: image), forKey: kCIInputImageKey)
        filter?.setValue(CIVector(x: luma.r * rest + s, y: luma.g * rest, z: luma.b * rest, w: 0), forKey: "inputRVector")
        filter?.setValue(CIVector(x: luma.r * rest, y: luma.g * rest + s, z: luma.b * rest, w: 0), forKey: "inputGVector")
        filter?.setValue(CIVector(x: luma.r * rest, y: luma.g * rest, z: luma.b * rest + s, w: 0), forKey: "inputBVector")
        guard let output = filter?.outputImage else { return nil }
        return GlassBake.render(output, extent: CGRect(x: 0, y: 0, width: image.width, height: image.height), blur: blur)
    }
}
