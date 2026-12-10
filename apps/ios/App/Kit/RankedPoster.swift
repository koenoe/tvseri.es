import SwiftUI

/// A poster in a numbered row (the web's `RankedTile`): the place as an
/// outlined numeral, Inter 800 with a 2 pt white/32 edge around a fill of
/// the page's ground, standing on the poster's baseline behind its left
/// edge. One digit takes half a poster's width before it, two digits a
/// smaller size and a little more. Decorative: the place is in the label.
struct RankedPoster<Tile: View>: View {
    let rank: Int
    let width: CGFloat
    @ViewBuilder let tile: Tile

    var body: some View {
        let twoDigits = rank > 9
        let size = width * (twoDigits ? 0.62 : 0.82)
        ZStack(alignment: .bottomLeading) {
            RankNumeral(text: "\(rank)", size: size)
                .offset(y: size * 0.14)
            tile
                .padding(.leading, width * (twoDigits ? 0.62 : 0.42))
        }
        .accessibilityElement(children: .contain)
        .accessibilityLabel(Text(verbatim: "\(rank)."))
    }
}

/// The outline drawn as eight copies of the numeral 2 pt out in white/32
/// under one in the ground's colour: SwiftUI's text has no stroke, and this
/// stays a few flat glyph draws, no blur or offscreen pass.
private struct RankNumeral: View {
    let text: String
    let size: CGFloat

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
                        .offset(x: Self.directions[index].width * 2, y: Self.directions[index].height * 2)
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

    private var numeral: some View {
        Text(verbatim: text)
            .font(Font.custom(KitFont.Face.inter.name, fixedSize: size).weight(.heavy))
            .tracking(-0.05 * size)
            .monospacedDigit()
            .lineLimit(1)
            .fixedSize()
    }
}
