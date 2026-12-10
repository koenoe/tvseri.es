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
        HStack(spacing: Spacing.iconGap) {
            if let glyph {
                // The board's 14 pt label icon, scaling with the subheadline style.
                GlyphIcon(glyph: glyph, textStyle: .subheadline)
                    .accessibilityHidden(true)
            }
            Text(verbatim: title)
                .kitFont(.overline)
                .textCase(.uppercase)
                .lineLimit(1)
        }
        .foregroundStyle(color)
        .accessibilityAddTraits(.isHeader)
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
