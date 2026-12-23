import SwiftUI

/// A Home card's own heading ("One season in stills"; the web's
/// `MomentLabel`): the icon 6 from the label in overline white/60, the
/// card's only heading.
struct CardLabel: View {
    let title: String
    let glyph: Glyph
    /// White/60; the Countdown's sits on its picture at /80 (`COUNTDOWN_LABEL`).
    var color: Color = .white.opacity(0.6)

    var body: some View {
        IconLine(glyph, size: glyph.pointSize, font: .overline) {
            Text(verbatim: title)
                .kitFont(.overline)
                .textCase(.uppercase)
                .lineLimit(1)
        }
        .foregroundStyle(color)
        .accessibilityElement(children: .combine)
        .accessibilityAddTraits(.isHeader)
    }
}
