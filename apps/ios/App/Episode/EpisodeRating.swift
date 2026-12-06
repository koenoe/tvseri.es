import Core
import SwiftUI

/// The episode's IMDb rating at the end of its facts line (`EpisodeFacts.tsx`
/// Rating): rated, the yellow star and "8.4 IMDb" at white/80; without one,
/// the greyed star (white/40) and "No rating" at white/60. The words are the
/// server's.
struct EpisodeRating: View {
    let rating: Episode.Rating

    @Environment(\.legibilityWeight) private var legibility

    var body: some View {
        HStack(spacing: Spacing.iconGap) {
            star
                .accessibilityHidden(true)
            Text(rating.text)
                .kitFont(.meta)
                .lineLimit(1)
                .foregroundStyle(.white.opacity(rating.rated ? 0.8 : 0.6))
        }
    }

    @ViewBuilder private var star: some View {
        if rating.rated {
            // Our icon set has no filled 13 pt star; the hero's rating draws
            // the same SF star in the same yellow.
            Image(systemName: "star.fill")
                .font(.system(size: 12))
                .foregroundStyle(Color.star)
        } else {
            Image(Glyph.star13.image(bold: legibility == .bold))
                .foregroundStyle(.white.opacity(0.4))
        }
    }
}
