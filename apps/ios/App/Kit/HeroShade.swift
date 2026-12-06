import Core
import SwiftUI

/// The web's hero shade (`components/background/heroShade.ts`, G1 "Ambient")
/// for every hero whose art sits under the bars: Home's Spotlight and the
/// series page. Bottom to top: the ambient (the same backdrop blurred,
/// saturated and dimmed, running `reach` past the hero and fading into the
/// colour), the sharp art dissolving into it through `mask`, then the tints
/// (the header's at half brightness; open wide the foot's and the side's).
/// The colour is the API's page colour. Phone values closed and held tall,
/// the web's desktop ones open wide (its 768 step).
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

    @Environment(\.kitWide) private var wide

    var body: some View {
        let recipe = Recipe(kind, wide: wide)
        let ink = Color(ink: color)
        ZStack(alignment: .top) {
            ambient(recipe, ink: ink)
            Picture(backdrop, .backdrop)
                .frame(height: height)
                .frame(maxWidth: .infinity)
                .clipped()
                .mask { stops(recipe.mask) { Color.black.opacity($0) } }
            tints(recipe, ink: ink)
        }
        .frame(height: height, alignment: .top)
        .accessibilityHidden(true)
    }

    private func ambient(_ recipe: Recipe, ink: Color) -> some View {
        let box = height + recipe.reach
        return Picture(Self.ambientSource(backdrop), .backdrop)
            .frame(height: box)
            .frame(maxWidth: .infinity)
            .scaleEffect(1.18)
            .blur(radius: recipe.blur, opaque: true)
            .saturation(1.4)
            .colorMultiply(Color(white: 0.62))
            .overlay {
                if recipe.reach > 0 {
                    // Clear at the hero's foot − 120, the colour at 55% at its
                    // foot + 80, the colour itself at the ambient's foot.
                    LinearGradient(
                        stops: [
                            .init(color: ink.opacity(0), location: max(0, (box - recipe.reach - 120) / box)),
                            .init(color: ink.opacity(0.55), location: (box - recipe.reach + 80) / box),
                            .init(color: ink, location: 1),
                        ],
                        startPoint: .top,
                        endPoint: .bottom
                    )
                }
            }
            .clipped()
            .frame(height: height, alignment: .top)
    }

    /// The header's tint (the colour at half brightness, so the bars read on
    /// bright art) and, open wide, the foot's and the side's; they run to the
    /// ambient's foot so the glow never shows a hard line.
    private func tints(_ recipe: Recipe, ink: Color) -> some View {
        let box = height + recipe.reach
        let half = Color(halfInk: color)
        return ZStack {
            LinearGradient(
                stops: [
                    .init(color: half.opacity(0.5), location: 0),
                    .init(color: half.opacity(0.3), location: 56 / box),
                    .init(color: half.opacity(0), location: recipe.header / box),
                ],
                startPoint: .top,
                endPoint: .bottom
            )
            if let foot = recipe.foot {
                stops(foot, from: .bottom, to: .top) { ink.opacity($0) }
            }
            if let side = recipe.side {
                stops(side, from: .leading, to: .trailing) { ink.opacity($0) }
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
        return url.replacingOccurrences(of: "/t/p/\(size)/", with: "/t/p/w300/")
    }

    private func stops(_ stops: [(Double, Double)], from: UnitPoint = .top, to: UnitPoint = .bottom, color: (Double) -> Color) -> LinearGradient {
        LinearGradient(stops: stops.map { .init(color: color($0.0), location: $0.1 / 100) }, startPoint: from, endPoint: to)
    }
}

/// `heroShade.ts`' RECIPE: [alpha, at %] stops per kind and width.
private struct Recipe {
    let mask: [(Double, Double)]
    let reach: CGFloat
    let header: CGFloat
    let blur: CGFloat
    var foot: [(Double, Double)]?
    var side: [(Double, Double)]?

    init(_ kind: HeroShade.Kind, wide: Bool) {
        blur = wide ? 60 : 44
        switch (kind, wide) {
        case (.show, false):
            mask = [(1, 0), (1, 42), (0.5, 64), (0, 90)]
            reach = 200
            header = 130
        case (.show, true):
            mask = [(1, 0), (1, 48), (0.55, 72), (0, 96)]
            reach = 0
            header = 150
            foot = [(1, 0), (0.5, 18), (0, 40)]
            side = [(0.78, 0), (0.6, 22), (0.3, 44), (0, 66)]
        case (.spotlight, false):
            mask = [(1, 0), (1, 46), (0.55, 68), (0, 92)]
            reach = 220
            header = 130
        case (.spotlight, true):
            mask = [(1, 0), (1, 50), (0.6, 70), (0, 94)]
            reach = 260
            header = 150
            side = [(0.55, 0), (0.3, 28), (0, 55)]
        }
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
