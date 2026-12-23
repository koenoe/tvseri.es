import SwiftUI

/// One meta fact: a 13 pt icon at the text's weight in its slot (DESIGN.md,
/// Icons; `IconLine`), 6 pt, then its words in `meta` white/60. Facts sit
/// 16 apart in a `MetaRow` (one line) or a `FlowLayout` (wrapping).
struct MetaItem: View {
    let text: String
    let glyph: Glyph?
    var color: Color = .white.opacity(0.6)
    var weight: Font.Weight? = nil
    /// The web's own line box where a place sets one (an upcoming tile's 18).
    var lineHeight: CGFloat? = nil

    /// Debug builds record the icon and words under this name (`IconLine`).
    var frame = ""

    var body: some View {
        // Always 13 pt, even for glyphs whose natural asset is larger.
        IconLine(glyph, font: .meta, lineHeight: lineHeight, iconWeight: weight ?? .regular, frame: frame) {
            Text(text)
                .kitFont(.meta, weight: weight, lineHeight: lineHeight)
                .lineLimit(1)
        }
        .foregroundStyle(color)
    }
}
