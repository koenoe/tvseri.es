import SwiftUI

/// The title and one fact under a poster (the web's `PosterCaption` with
/// its `CaptionFacts`): the title in meta semibold (tile title open wide),
/// the fact in caption white/60 (meta open wide) after its glyph, 4 apart:
/// Essentials' year, a length's runtime.
struct PosterCaption: View {
    let title: String
    let fact: String
    var glyph: Glyph = .calendar13

    @Environment(\.pose) private var pose

    var body: some View {
        let wide = pose == .wide
        VStack(alignment: .leading, spacing: Spacing.s4) {
            Text(verbatim: title)
                .kitFont(wide ? .tileTitle : .meta, weight: .semibold)
                .foregroundStyle(.white)
                .lineLimit(1)
            HStack(spacing: Spacing.iconGap) {
                if !fact.isEmpty {
                    GlyphIcon(glyph: glyph, size: 13, textStyle: .footnote)
                        .accessibilityHidden(true)
                    Text(verbatim: fact)
                        .kitFont(wide ? .meta : .caption)
                        .monospacedDigit()
                }
            }
            .foregroundStyle(.white.opacity(0.6))
            .frame(height: 20)
        }
    }
}
