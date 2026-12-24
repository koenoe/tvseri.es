import SwiftUI

/// A poster over its title and one fact, 10 apart, at the poster's width.
/// VoiceOver reads the whole as the poster's one button: the title is its
/// name already, so only the fact joins it.
struct CaptionedPoster: View {
    let tile: PosterTile
    let fact: String
    var glyph: Glyph = .calendar13

    var body: some View {
        VStack(alignment: .leading, spacing: 10) {
            tile
                .accessibilityValue(Text(verbatim: fact), isEnabled: !fact.isEmpty)
            PosterCaption(title: tile.title, fact: fact, glyph: glyph)
                .frame(width: tile.width, alignment: .leading)
                .accessibilityHidden(true)
        }
    }
}

/// The title and one fact under a poster (the web's `PosterCaption` with
/// its `CaptionFacts`): the title in meta semibold (tile title open wide),
/// the fact in caption white/60 (meta open wide) after its glyph, 4 apart:
/// Essentials' year, a length's runtime.
private struct PosterCaption: View {
    let title: String
    let fact: String
    let glyph: Glyph

    @Environment(\.pose) private var pose

    var body: some View {
        let wide = pose == .wide
        VStack(alignment: .leading, spacing: Spacing.s4) {
            Text(verbatim: title)
                .kitFont(wide ? .tileTitle : .meta, weight: .semibold)
                .foregroundStyle(.white)
                .lineLimit(1)
            // Without a fact (a placeholder) the line keeps its 20.
            IconLine(fact.isEmpty ? nil : glyph, font: wide ? .meta : .caption) {
                Text(verbatim: fact)
                    .kitFont(wide ? .meta : .caption)
                    .monospacedDigit()
            }
            .foregroundStyle(.white.opacity(0.6))
            .frame(height: 20)
        }
    }
}
