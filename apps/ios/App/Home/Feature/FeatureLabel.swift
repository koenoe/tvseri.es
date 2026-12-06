import Core
import SwiftUI

/// A feature's heading inside its card (the boards' `k-meta-item
/// k-overline k-c-60`, the web's `MomentLabel`): the icon 6 from the label
/// in overline white/60, the card's only heading.
struct FeatureLabel: View {
    let title: String
    let glyph: Glyph?

    var body: some View {
        HStack(spacing: Spacing.iconGap) {
            if let glyph {
                GlyphIcon(glyph: glyph, textStyle: .footnote)
                    .accessibilityHidden(true)
            }
            Text(verbatim: title)
                .kitFont(.overline)
                .textCase(.uppercase)
                .lineLimit(1)
        }
        .foregroundStyle(.white.opacity(0.6))
        .accessibilityAddTraits(.isHeader)
    }
}

extension Home.Feature.Kind {
    /// The web's label icons (`MomentLabel` glyphs): archive's clock, the
    /// countdown's calendar. Did you know's info and the stills' film strip
    /// have no `Glyph` yet, so they draw none until the set gains them.
    var labelGlyph: Glyph? {
        switch self {
        case .archive: .clock13
        case .countdown: .calendar13
        case .didYouKnow, .stills, .binge, .unknown: nil
        }
    }
}
