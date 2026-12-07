import Core
import SwiftUI

/// ★ 7.9 / 10 with the votes under it — or ☆ – / 10 + "No rating" when the
/// series has an IMDb page without a rating yet — at the web hero's sizes
/// (`ImdbRating.tsx`, measured in production): closed and held tall the
/// star's 22 pt box, the value 20 semibold on a 20 line, at least 60 wide;
/// open wide (the web's md, as Safari on the Duo is) a 24 box, 24 on a 22
/// line, at least 65. "/ 10" 14 at white/60 4 after the value, the votes
/// (or "No rating") 12 at white/60 2 under it, the star 10 before them.
/// Links to IMDb when a URL is present.
struct IMDbRating: View {
    let imdb: Series.IMDb

    @Environment(\.kitWide) private var wide
    @ScaledMetric(relativeTo: .title3) private var scale: CGFloat = 1

    var body: some View {
        if let url = imdb.url.flatMap(URL.init(string:)) {
            Link(destination: url) {
                badge
                    .contentShape(.rect)
            }
            .buttonStyle(.plain)
            .accessibilityElement(children: .ignore)
            .accessibilityLabel(accessibilityLabel)
            .accessibilityAddTraits(.isLink)
        } else {
            badge
                .accessibilityElement(children: .ignore)
                .accessibilityLabel(accessibilityLabel)
        }
    }

    private var badge: some View {
        let star: CGFloat = wide ? 24 : 22
        let isRated = imdb.rating != nil
        return HStack(alignment: .center, spacing: 10) {
            starView(size: star * scale, rated: isRated)
                .frame(width: star * scale, height: star * scale)
            VStack(alignment: .leading, spacing: Spacing.s2) {
                HStack(alignment: .firstTextBaseline, spacing: Spacing.s4) {
                    Text(imdb.rating?.value ?? "–")
                        .kitFont(.title2, lineHeight: wide ? 22 : 20)
                        .monospacedDigit()
                        .foregroundStyle(isRated ? .white : .white.opacity(0.6))
                    Text(.imdbOutOfTen)
                        .kitFont(.bodySm, lineHeight: 14)
                        .foregroundStyle(.white.opacity(0.6))
                }
                .frame(minWidth: (wide ? 65 : 60) * scale, alignment: .leading)
                if let rating = imdb.rating {
                    if !rating.votes.isEmpty {
                        Text(rating.votes)
                            .kitFont(.caption, lineHeight: 12)
                            .monospacedDigit()
                            .foregroundStyle(.white.opacity(0.6))
                    }
                } else {
                    Text(.imdbNoRating)
                        .kitFont(.caption, lineHeight: 12)
                        .foregroundStyle(.white.opacity(0.6))
                }
            }
        }
        .fixedSize()
    }

    @ViewBuilder private func starView(size: CGFloat, rated: Bool) -> some View {
        if rated {
            GlyphIcon(glyph: .star13, fitting: Glyph.star13.drawn(at: size))
                .foregroundStyle(Color.star)
        } else {
            GlyphIcon(systemName: "star", fitting: Glyph.star13.drawn(at: size))
                .foregroundStyle(.white.opacity(0.4))
        }
    }

    private var accessibilityLabel: Text {
        guard let rating = imdb.rating else {
            return Text(.imdbNoRatingLabel)
        }
        if rating.votes.isEmpty {
            return Text(.imdbRatingNoVotesLabel(rating.value))
        }
        return Text(.imdbRatingLabel(rating.value, rating.votes))
    }
}
