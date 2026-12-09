import Artwork
import Core
import SwiftUI

/// The web's hero shade (`components/background/heroShade.ts`, G1 "Ambient")
/// for every hero whose art sits under the bars: Home's Spotlight and the
/// series page. Bottom to top: the ambient (the same backdrop blurred,
/// saturated and dimmed, running `reach` past the hero and fading into the
/// colour), the sharp art dissolving into it, then the tints (the header's
/// at half brightness, and the left one as the box turns landscape). The
/// colour is the API's page colour. One proportional recipe for every pose
/// (`HeroShadeRecipe`): unfolding rescales it, nothing swaps.
///
/// The art dissolves without a mask (an offscreen pass every frame): it is
/// drawn bare and the ambient is laid over it again through a baked alpha
/// (`HeroVeil`), which composes to the same picture.
struct HeroShade: View {
    nonisolated enum Kind {
        case show, spotlight
    }

    let kind: Kind
    let backdrop: String
    /// The API's `#rrggbb` page colour.
    let color: String
    /// Home's Spotlight: the deck's live ground colour (`SpotlightGround`),
    /// so the slide's fade and the page background morph as one colour.
    /// Only the ink layers call it (`HeroInkLayer`): a drag redraws those
    /// gradients, never the pictures.
    var liveInk: (@MainActor () -> Color)? = nil
    /// When true, the view's layout height includes `recipe.reach` so a paging
    /// `ScrollView` never clips the ambient glow at `height` during zoom-back.
    var includeReachInFrame = false
    /// The hero's height; the ambient runs `reach` further.
    let height: CGFloat

    @Environment(\.windowSize) private var window

    var body: some View {
        layers(HeroShadeRecipe(kind, height: height, window: window))
            .frame(maxWidth: .infinity)
            .accessibilityHidden(true)
    }

    private var ink: HeroInk {
        HeroInk(hex: color, live: liveInk)
    }

    private func layers(_ recipe: HeroShadeRecipe) -> some View {
        let frameHeight = includeReachInFrame ? recipe.box : height
        return ZStack(alignment: .top) {
            ambient(recipe, frameHeight: frameHeight)
            Picture(backdrop, .hero)
                .frame(height: height)
                .frame(maxWidth: .infinity)
                .clipped()
            if !backdrop.isEmpty {
                HeroVeil(ambient: Self.ambientSource(backdrop), recipe: recipe, ink: ink)
            }
            tints(recipe, frameHeight: frameHeight)
        }
        .frame(height: frameHeight, alignment: .top)
    }

    /// The ambient bitmap is pre-blurred, saturated (1.4x) and dimmed (0.62x)
    /// once inside `DecodeSlot.ambient`'s processor, so this layer renders as a
    /// plain cached `UIImage` with zero live `CAFilter` blur hitch on pop.
    private func ambient(_ recipe: HeroShadeRecipe, frameHeight: CGFloat) -> some View {
        let fade = recipe.fade
        return Picture(Self.ambientSource(backdrop), .ambient)
            .modifier(AmbientPlacement(box: recipe.box))
            .overlay {
                HeroInkLayer(ink: ink) { ink in
                    Self.gradient(fade) { ink.color.opacity($0) }
                }
            }
            .clipped()
            .frame(height: frameHeight, alignment: .top)
    }

    /// The header's tint (the colour at half brightness, so the bars read on
    /// bright art) and the left one behind the words, as strong as the box is
    /// landscape; they run to the ambient's foot so the glow never shows a
    /// hard line.
    private func tints(_ recipe: HeroShadeRecipe, frameHeight: CGFloat) -> some View {
        let box = recipe.box
        let header: HeroShadeRecipe.Stops = [
            .init(alpha: 0.5, at: 0),
            .init(alpha: 0.3, at: recipe.headerMid / box),
            .init(alpha: 0, at: recipe.headerEnd / box),
        ]
        return HeroInkLayer(ink: ink) { ink in
            ZStack {
                Self.gradient(header) { ink.half.opacity($0) }
                if recipe.sideStrength > 0 {
                    Self.gradient(recipe.side, from: .leading, to: .trailing) { ink.color.opacity($0 * recipe.sideStrength) }
                }
            }
        }
        .frame(height: box)
        .frame(height: frameHeight, alignment: .top)
    }

    /// The web's `ambientSource`: TMDB's 300 px backdrop, through the same
    /// ladder as every picture (`TMDBImage`). Blurred and scaled up it looks
    /// the same as the full file, costs a twentieth of it and blurs a tiny
    /// bitmap. Anything not from TMDB as it is.
    static func ambientSource(_ url: String) -> String {
        TMDBImage.sized(url, pixels: DecodeSlot.ambient.pixelWidth(on: 1))
    }

    static func gradient(_ stops: HeroShadeRecipe.Stops, from: UnitPoint = .top, to: UnitPoint = .bottom, color: (Double) -> Color) -> LinearGradient {
        LinearGradient(stops: stops.map { .init(color: color($0.alpha), location: $0.at) }, startPoint: from, endPoint: to)
    }
}

/// Where the ambient sits: its box under the hero, grown 1.18× about the
/// middle so the blur's soft edges fall outside. The veil's copy sits
/// exactly here too.
struct AmbientPlacement: ViewModifier {
    let box: CGFloat

    func body(content: Content) -> some View {
        content
            .frame(height: box)
            .frame(maxWidth: .infinity)
            .scaleEffect(1.18)
    }
}

/// A shade's ink: the API's colour, or the Spotlight's live one.
struct HeroInk {
    let hex: String
    let live: (@MainActor () -> Color)?

    /// The ink and its half brightness, as one layer draws them.
    struct Resolved {
        let color: Color
        let half: Color
    }

    @MainActor func resolved() -> Resolved {
        if let live {
            let color = live()
            return Resolved(color: color, half: color.mix(with: .black, by: 0.5))
        }
        return Resolved(color: Color(ink: hex), half: Color(halfInk: hex))
    }
}

/// The one place a shade reads its ink, so a live ink (a Spotlight drag,
/// every frame) re-runs these gradients alone and none of the pictures.
struct HeroInkLayer<Content: View>: View {
    let ink: HeroInk
    @ViewBuilder let content: (HeroInk.Resolved) -> Content

    var body: some View {
        content(ink.resolved())
    }
}

extension Color {
    /// The API colour at half brightness (the web's `halfBrightness`), for
    /// the header tint; the ground's when the colour isn't six hex digits.
    init(halfInk hex: String) {
        if let color = HexColor(hex) {
            self.init(.sRGB, red: color.red / 2, green: color.green / 2, blue: color.blue / 2)
        } else {
            self.init(.groundDeep)
        }
    }
}
