import Artwork
import SwiftUI

/// A Stats card on a series' backdrop: the art filling the card whatever its
/// width, its own colour rising from the foot, the words over it. It opens
/// the series.
struct StatsArtCard<Words: View>: View {
    let route: SeriesRoute
    let backdrop: String
    /// The backdrop's ink, the shade's colour.
    let color: String
    /// Nil fills the column.
    var width: CGFloat?
    let height: CGFloat
    /// The shade's strength at the foot and at 65%, and where it's gone.
    var shade = (foot: 0.96, middle: 0.45, end: 0.9)
    @ViewBuilder let words: Words

    var body: some View {
        let shape = RoundedRectangle(cornerRadius: 12)
        let ink = Color(ink: color)

        NavigationLink(value: route) {
            ZStack(alignment: .bottomLeading) {
                Color(.groundDeep)
                    .overlay {
                        if !backdrop.isEmpty {
                            Picture(backdrop, .hero, slot: .card)
                                .scaledToFill()
                        }
                    }
                    .overlay {
                        LinearGradient(
                            stops: [
                                .init(color: ink.opacity(shade.foot), location: 0),
                                .init(color: ink.opacity(shade.middle), location: 0.65),
                                .init(color: .clear, location: shade.end),
                            ],
                            startPoint: .bottom,
                            endPoint: .top
                        )
                    }
                    .clipped()
                    .frame(width: width, height: height)

                words
            }
            .frame(width: width, height: height)
            .clipShape(shape)
            .overlay { shape.strokeBorder(.white.opacity(0.1), lineWidth: 1) }
        }
        .buttonStyle(TileButton())
        .seriesZoomSource(route)
    }
}
