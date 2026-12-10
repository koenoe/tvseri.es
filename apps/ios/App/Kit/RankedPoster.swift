import SwiftUI

/// A poster in a numbered row (the web's `RankedTile` and `numeralFit`):
/// the place as an outlined numeral, Inter 800 with a white/32 edge round a
/// fill of the page's ground, standing on the poster's baseline behind its
/// left edge. Sizes are in tile widths, so numeral and poster scale
/// together: one digit at 240 of a 290 tile, its box ending at 146; two
/// digits at 200, the last running 40 behind the poster, the tile as wide
/// as its number needs. Decorative: the place is in the label.
struct RankedPoster<Tile: View>: View {
    let rank: Int
    /// The row's tile (`--row-tile`): a one-digit tile's whole width.
    let tile: CGFloat
    /// The poster's share of the tile (`--ranked-poster`).
    let posterShare: CGFloat
    @ViewBuilder let poster: Tile

    var body: some View {
        let fit = RankFit(rank: rank)
        let size = fit.em * tile
        // `line-height: 0.8` on the box's foot puts Inter's baseline 0.037
        // em above the tile's: the text's own box hangs its descent below.
        let drop = size * (RankFit.interDescent - 0.037)
        // The numeral sits behind, out of the layout, as the web's absolute box.
        poster
            .frame(width: tile * posterShare)
            .frame(width: fit.tile * tile, alignment: .trailing)
            .background(alignment: .bottomTrailing) {
                RankNumeral(text: "\(rank)", size: size, twoDigits: rank > 9, edge: max(1.5, tile * 0.0069))
                    .padding(.trailing, fit.right * tile)
                    .offset(y: drop)
            }
        .accessibilityElement(children: .contain)
        .accessibilityLabel(Text(verbatim: "\(rank)."))
    }
}

/// The web's `numeralFit`, in tile widths.
struct RankFit: Equatable {
    var em: CGFloat
    /// The numeral box's right edge, from the tile's right.
    var right: CGFloat
    var tile: CGFloat

    /// Inter's descent (hhea), in em: where SwiftUI's text box ends under the baseline.
    static let interDescent: CGFloat = 0.2421875

    private static let reference: CGFloat = 290
    private static let poster: CGFloat = 180 / 290
    private static let track: CGFloat = -50
    /// Inter 800's proportional digits in 1/1000 em: advance, ink start, ink end.
    private static let digits: [Character: (CGFloat, CGFloat, CGFloat)] = [
        "0": (665, 25, 640), "1": (401, 18, 354), "2": (614, 33, 577), "3": (628, 30, 603),
        "4": (673, 30, 642), "5": (610, 24, 584), "6": (631, 25, 605), "7": (564, 21, 543),
        "8": (627, 25, 602), "9": (631, 25, 605),
    ]

    init(rank: Int) {
        guard rank > 9 else {
            self.init(em: 240 / 290, right: 0.49655, tile: 1)
            return
        }
        let shapes = String(rank).map { Self.digits[$0] ?? Self.digits["0"]! }
        let advance = shapes.reduce(0) { $0 + $1.0 + Self.track }
        let last = shapes[shapes.count - 1]
        let inkEnd = advance - last.0 - Self.track + last.2
        let inkStart = shapes[0].1
        let em: CGFloat = 200 / 290
        let unit = em / 1000
        let tuck: CGFloat = 40 / Self.reference
        self.init(
            em: em,
            right: Self.poster - tuck - (advance - inkEnd) * unit,
            tile: 2 / Self.reference + (inkEnd - inkStart) * unit - tuck + Self.poster
        )
    }

    init(em: CGFloat, right: CGFloat, tile: CGFloat) {
        self.em = em
        self.right = right
        self.tile = tile
    }
}

/// The outline drawn as eight copies of the numeral `edge` out in white/32
/// under one in the ground's colour (the web's stroke under a fill, `paint-
/// order`): SwiftUI's text has no stroke, and this stays a few flat glyph
/// draws, no blur or offscreen pass.
private struct RankNumeral: View {
    let text: String
    let size: CGFloat
    let twoDigits: Bool
    let edge: CGFloat

    private static let directions: [CGSize] = [
        CGSize(width: -1, height: -1), CGSize(width: 0, height: -1), CGSize(width: 1, height: -1),
        CGSize(width: -1, height: 0), CGSize(width: 1, height: 0),
        CGSize(width: -1, height: 1), CGSize(width: 0, height: 1), CGSize(width: 1, height: 1),
    ]

    var body: some View {
        ZStack {
            // One layer at 32%, so the copies' overlaps don't darken it.
            ZStack {
                ForEach(Self.directions.indices, id: \.self) { index in
                    numeral
                        .offset(x: Self.directions[index].width * edge, y: Self.directions[index].height * edge)
                }
            }
            .foregroundStyle(.white)
            .compositingGroup()
            .opacity(0.32)
            numeral
                .foregroundStyle(Color(.ground))
        }
        .accessibilityHidden(true)
    }

    /// One digit tabular, two in their natural shape at −0.05 em.
    @ViewBuilder private var numeral: some View {
        let text = Text(verbatim: text)
            .font(Font.custom(KitFont.Face.inter.name, fixedSize: size).weight(.heavy))
            .tracking(twoDigits ? -0.05 * size : 0)
        Group {
            if twoDigits {
                text
            } else {
                text.monospacedDigit()
            }
        }
        .lineLimit(1)
        .fixedSize()
    }
}
