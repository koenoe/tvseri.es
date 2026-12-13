import Core
import SwiftUI

/// The episode's IMDb rating at the end of its facts line (`EpisodeFacts.tsx`
/// Rating): rated, the yellow star and "8.4 IMDb" at white/80; without one,
/// the greyed star (white/40) and "No rating" at white/60. The words are the
/// server's.
struct EpisodeRating: View {
    let rating: Episode.Rating


    var body: some View {
        Group {
            if rating.rated {
                IconLine(.star13, iconStyle: AnyShapeStyle(.ghostless(.star))) { words }
            } else {
                IconLine(systemName: "star", iconStyle: AnyShapeStyle(.white.opacity(0.4))) { words }
            }
        }
    }

    private var words: some View {
        Text(rating.text)
            .kitFont(.meta)
            .lineLimit(1)
            .foregroundStyle(.white.opacity(rating.rated ? 0.8 : 0.6))
    }
}
