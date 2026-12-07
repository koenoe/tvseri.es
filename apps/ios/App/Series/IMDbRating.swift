import Core
import SwiftUI

/// ★ 7.9 / 10 with the votes under it, at the web hero's sizes
/// (`ImdbRating.tsx`, measured in production): closed and held tall the
/// star's 22 pt box, the value 20 semibold on a 20 line, at least 60 wide;
/// open wide (the web's md, as Safari on the Duo is) a 24 box, 24 on a 22
/// line, at least 65. "/ 10" 14 at white/60 4 after the value, the votes
/// 12 at white/60 2 under it, the star 10 before them. The star is the
/// one yellow on the page.
struct IMDbRating: View {
    let rating: Series.IMDb.Rating

    @Environment(\.kitWide) private var wide
    @ScaledMetric(relativeTo: .title3) private var scale: CGFloat = 1

    var body: some View {
        let star: CGFloat = wide ? 24 : 22
        HStack(alignment: .center, spacing: 10) {
            GlyphIcon(glyph: .star13, fitting: Glyph.star13.drawn(at: star * scale))
                .frame(width: star * scale, height: star * scale)
                .foregroundStyle(Color.star)
            VStack(alignment: .leading, spacing: Spacing.s2) {
                HStack(alignment: .firstTextBaseline, spacing: Spacing.s4) {
                    Text(rating.value)
                        .kitFont(.title2, lineHeight: wide ? 22 : 20)
                        .monospacedDigit()
                        .foregroundStyle(.white)
                    Text(.imdbOutOfTen)
                        .kitFont(.bodySm, lineHeight: 14)
                        .foregroundStyle(.white.opacity(0.6))
                }
                .frame(minWidth: (wide ? 65 : 60) * scale, alignment: .leading)
                if !rating.votes.isEmpty {
                    Text(rating.votes)
                        .kitFont(.caption, lineHeight: 12)
                        .monospacedDigit()
                        .foregroundStyle(.white.opacity(0.6))
                }
            }
        }
        .fixedSize()
        .accessibilityElement()
        .accessibilityLabel(Text(.imdbRatingLabel(rating.value, rating.votes)))
    }
}
