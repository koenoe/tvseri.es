import Artwork
import Core
import SwiftUI

/// The web's hero shade (`components/background/heroShade.ts`, G1 "Ambient")
/// for every hero whose art sits under the bars: Home's Spotlight and the
/// series page. Bottom to top: the ambient (the same backdrop blurred,
/// saturated and dimmed, running `reach` past the hero and fading into the
/// colour), the sharp art dissolving into it through `mask`, then the tints
/// (the header's at half brightness, and the left one as the box turns
/// landscape). The colour is the API's page colour. One proportional recipe
/// for every pose (`HeroShadeRecipe`): unfolding rescales it, nothing swaps.
struct HeroShade: View {
    nonisolated enum Kind {
        case show, spotlight
    }

    let kind: Kind
    let backdrop: String
    /// The API's `#rrggbb` page colour.
    let color: String
    /// Optional live-interpolated ink (Home's Spotlight paging ground) so the
    /// slide's fade and the whole page background morph as one seamless colour.
    var inkOverride: Color? = nil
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

    private func layers(_ recipe: HeroShadeRecipe) -> some View {
        let ink = inkOverride ?? Color(ink: color)
        let frameHeight = includeReachInFrame ? height + recipe.reach : height
        return ZStack(alignment: .top) {
            ambient(recipe, ink: ink, frameHeight: frameHeight)
            Picture(backdrop, .hero)
                .frame(height: height)
                .frame(maxWidth: .infinity)
                .clipped()
                .mask { gradient(recipe.mask) { Color.black.opacity($0) } }
            tints(recipe, ink: ink, frameHeight: frameHeight)
        }
        .frame(height: frameHeight, alignment: .top)
    }

    /// The ambient bitmap is pre-blurred, saturated (1.4x) and dimmed (0.62x)
    /// once inside `DecodeSlot.ambient`'s processor, so this layer renders as a
    /// plain cached `UIImage` with zero live `CAFilter` blur hitch on pop.
    private func ambient(_ recipe: HeroShadeRecipe, ink: Color, frameHeight: CGFloat) -> some View {
        let box = height + recipe.reach
        return Picture(Self.ambientSource(backdrop), .ambient)
            .frame(height: box)
            .frame(maxWidth: .infinity)
            .scaleEffect(1.18)
            .overlay {
                LinearGradient(
                    stops: [
                        .init(color: ink.opacity(0), location: max(0, (height - recipe.fadeAbove) / box)),
                        .init(color: ink.opacity(0.55), location: (height + recipe.fadeBelow) / box),
                        .init(color: ink, location: 1),
                    ],
                    startPoint: .top,
                    endPoint: .bottom
                )
            }
            .clipped()
            .frame(height: frameHeight, alignment: .top)
    }

    /// The header's tint (the colour at half brightness, so the bars read on
    /// bright art) and the left one behind the words, as strong as the box is
    /// landscape; they run to the ambient's foot so the glow never shows a
    /// hard line.
    private func tints(_ recipe: HeroShadeRecipe, ink: Color, frameHeight: CGFloat) -> some View {
        let box = height + recipe.reach
        let half = inkOverride.map { $0.mix(with: .black, by: 0.5) } ?? Color(halfInk: color)
        return ZStack {
            LinearGradient(
                stops: [
                    .init(color: half.opacity(0.5), location: 0),
                    .init(color: half.opacity(0.3), location: recipe.headerMid / box),
                    .init(color: half.opacity(0), location: recipe.headerEnd / box),
                ],
                startPoint: .top,
                endPoint: .bottom
            )
            if recipe.sideStrength > 0 {
                gradient(recipe.side, from: .leading, to: .trailing) { ink.opacity($0 * recipe.sideStrength) }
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

    private func gradient(_ stops: HeroShadeRecipe.Stops, from: UnitPoint = .top, to: UnitPoint = .bottom, color: (Double) -> Color) -> LinearGradient {
        LinearGradient(stops: stops.map { .init(color: color($0.alpha), location: $0.at) }, startPoint: from, endPoint: to)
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
