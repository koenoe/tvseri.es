import Core
import SwiftUI

/// ★ 7.9 / 10 with the votes under it, as the web's hero. The star is the
/// one yellow on the page.
struct IMDbRating: View {
    let rating: Series.IMDb.Rating

    var body: some View {
        HStack(alignment: .center, spacing: Spacing.s8) {
            // The board's 24 pt star, the page's one yellow.
            Image(systemName: "star.fill")
                .font(.system(size: 20))
                .frame(width: 24, height: 24)
                .foregroundStyle(Color.star)
            VStack(alignment: .leading, spacing: 0) {
                HStack(alignment: .firstTextBaseline, spacing: Spacing.s4) {
                    Text(rating.value)
                        .kitFont(.title3)
                        .foregroundStyle(.white)
                    Text(.imdbOutOfTen)
                        .kitFont(.bodySm)
                        .foregroundStyle(.white.opacity(0.6))
                }
                if !rating.votes.isEmpty {
                    Text(rating.votes)
                        .kitFont(.caption)
                        .foregroundStyle(.white.opacity(0.6))
                }
            }
        }
        .accessibilityElement()
        .accessibilityLabel(Text(.imdbRatingLabel(rating.value, rating.votes)))
    }
}
