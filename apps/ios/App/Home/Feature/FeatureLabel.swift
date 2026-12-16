import Core
import SwiftUI

/// A feature's heading inside its card (the boards' `k-meta-item
/// k-overline k-c-60`, the web's `MomentLabel`): the icon 6 from the label
/// in overline white/60, the card's only heading.
struct FeatureLabel: View {
    let title: String
    let glyph: Glyph?
    /// White/60; the Countdown's sits on its picture at /80 (`COUNTDOWN_LABEL`).
    var color: Color = .white.opacity(0.6)

    var body: some View {
        // The board's label icon at its own size.
        IconLine(glyph, size: glyph?.pointSize ?? 0, font: .overline) {
            Text(verbatim: title)
                .kitFont(.overline)
                .textCase(.uppercase)
                .lineLimit(1)
        }
        .foregroundStyle(color)
        .accessibilityAddTraits(.isHeader)
    }
}

/// A feature card's top line (the web's `OverlineRow`): its label left and,
/// on a card of more than one page, the page control right, opposite it,
/// both centred on one line (Did you know, the next big premiere).
struct FeatureOverline: View {
    let title: String
    let glyph: Glyph?
    var color: Color = .white.opacity(0.6)
    let count: Int
    @Binding var page: Int

    var body: some View {
        HStack(alignment: .center, spacing: Spacing.s12) {
            FeatureLabel(title: title, glyph: glyph, color: color)
            Spacer(minLength: 0)
            if count > 1 {
                PageControl(count: count, page: $page)
            }
        }
    }
}

extension Home.Feature.Kind {
    /// The web's label icons (`MomentLabel` glyphs).
    var labelGlyph: Glyph? {
        switch self {
        case .archive: .clock13
        case .countdown: .calendar13
        case .didYouKnow: .info14
        case .stills: .variantFilmStrip14
        case .binge: .variantHourglass14
        case .unknown: nil
        }
    }
}
