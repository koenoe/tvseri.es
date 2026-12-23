import SwiftUI

/// A Home card's own heading ("One season in stills", "What's on"; the
/// web's `MomentLabel`): the icon 6 from the label in overline white/60, the
/// card's only heading.
struct CardLabel: View {
    let title: String
    var glyph: Glyph?
    /// An SF Symbol in the glyph's place, at 16.
    var symbol: String?
    /// White/60; the Countdown's sits on its picture at /80 (`COUNTDOWN_LABEL`).
    var color: Color = .white.opacity(0.6)

    var body: some View {
        Group {
            if let symbol {
                IconLine(systemName: symbol, size: 16, font: .overline) { words }
            } else {
                IconLine(glyph, size: glyph?.pointSize ?? 0, font: .overline) { words }
            }
        }
        .foregroundStyle(color)
        .accessibilityElement(children: .combine)
        .accessibilityAddTraits(.isHeader)
    }

    private var words: some View {
        Text(verbatim: title)
            .kitFont(.overline)
            .textCase(.uppercase)
            .lineLimit(1)
    }
}
