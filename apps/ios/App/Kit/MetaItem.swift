import SwiftUI

/// One meta fact: a 13 pt icon at the text's weight in its slot (DESIGN.md,
/// Icons; `IconLine`), 6 pt, then its words in `meta` white/60. Facts sit
/// 16 apart in a `MetaRow` (one line) or a `FlowLayout` (wrapping).
struct MetaItem: View {
    /// `small` is an override for Premieres' ticket, whose column holds a
    /// whole date only a size down: 12, its digits all as wide.
    enum Size {
        case regular, small
    }

    let text: String
    let glyph: Glyph?
    var color: Color = .white.opacity(0.6)
    var weight: Font.Weight? = nil
    /// The web's own line box where a place sets one (an upcoming tile's 18).
    var lineHeight: CGFloat? = nil
    var size = Size.regular

    /// Debug builds record the icon and words under this name (`IconLine`).
    var frame = ""

    var body: some View {
        let font: KitFont = size == .small ? .caption : .meta
        let words = Text(text)
        // Its own size, even for glyphs whose natural asset is larger.
        IconLine(glyph, size: size == .small ? 12 : 13, font: font, lineHeight: lineHeight, iconWeight: weight ?? .regular, frame: frame) {
            (size == .small ? words.monospacedDigit() : words)
                .kitFont(font, weight: weight, lineHeight: lineHeight)
                .lineLimit(1)
        }
        .foregroundStyle(color)
    }
}
