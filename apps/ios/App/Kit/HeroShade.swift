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
    enum Kind {
        case show, spotlight
    }

    let kind: Kind
    let backdrop: String
    /// The API's `#rrggbb` page colour.
    let color: String
    /// The hero's height; the ambient runs `reach` further.
    let height: CGFloat

    var body: some View {
        // The box's width only sets the side tint's strength: read where it
        // can't feed back into layout (a GeometryReader in an overlay).
        Color.clear
            .frame(height: height)
            .frame(maxWidth: .infinity)
            .overlay(alignment: .top) {
                GeometryReader { proxy in
                    layers(HeroShadeRecipe(kind, size: CGSize(width: proxy.size.width, height: height)))
                }
            }
            .accessibilityHidden(true)
    }

    private func layers(_ recipe: HeroShadeRecipe) -> some View {
        let ink = Color(ink: color)
        return ZStack(alignment: .top) {
            ambient(recipe, ink: ink)
            Picture(backdrop, .hero)
                .frame(height: height)
                .frame(maxWidth: .infinity)
                .clipped()
                .mask { gradient(recipe.mask) { Color.black.opacity($0) } }
            tints(recipe, ink: ink)
        }
        .frame(height: height, alignment: .top)
    }

    private func ambient(_ recipe: HeroShadeRecipe, ink: Color) -> some View {
        let box = height + recipe.reach
        return Picture(Self.ambientSource(backdrop), .ambient)
            .frame(height: box)
            .frame(maxWidth: .infinity)
            .scaleEffect(1.18)
            .blur(radius: recipe.blur, opaque: true)
            .saturation(1.4)
            .colorMultiply(Color(white: 0.62))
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
            .frame(height: height, alignment: .top)
    }

    /// The header's tint (the colour at half brightness, so the bars read on
    /// bright art) and the left one behind the words, as strong as the box is
    /// landscape; they run to the ambient's foot so the glow never shows a
    /// hard line.
    private func tints(_ recipe: HeroShadeRecipe, ink: Color) -> some View {
        let box = height + recipe.reach
        let half = Color(halfInk: color)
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
        .frame(height: height, alignment: .top)
    }

    /// The web's `ambientSource`: TMDB's 300 px backdrop. Blurred and scaled
    /// up it looks the same as the full file, costs a twentieth of it and
    /// blurs a tiny bitmap. Anything not from TMDB as it is.
    static func ambientSource(_ url: String) -> String {
        guard url.hasPrefix("https://image.tmdb.org/t/p/"),
              let size = url.dropFirst("https://image.tmdb.org/t/p/".count).split(separator: "/").first
        else { return url }
        return url.replacing("/t/p/\(size)/", with: "/t/p/w300/")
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
