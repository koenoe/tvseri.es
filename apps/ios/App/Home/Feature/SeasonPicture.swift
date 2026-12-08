import Artwork
import Core
import SwiftUI

/// The season picture (the board's 400 × 225 `k-backdrop`, the web's
/// `SeasonPicture`): the series' backdrop under a fade from the foot (black
/// 75% to clear at 60%), the season's poster 56 wide (r6) 16 in from the
/// foot and side, and 88 in, 4 apart, the series' title in title3 over its
/// meta. It opens the series.
struct SeasonPicture: View {
    let stills: Home.Feature.Stills

    @Environment(\.pose) private var pose

    var body: some View {
        let show = stills.show
        let route = SeriesRoute(
            id: show.id,
            source: StillsCard.source,
            color: show.color,
            season: stills.season.number,
            hasAired: show.inferredHasAired()
        )
        NavigationLink(value: route) {
            Picture(show.backdrop, .hero, slot: .card)
                .background(.white.opacity(0.06))
                .overlay {
                    LinearGradient(
                        stops: [.init(color: .black.opacity(0.75), location: 0), .init(color: .black.opacity(0), location: 0.6)],
                        startPoint: .bottom,
                        endPoint: .top
                    )
                }
                .overlay(alignment: .bottomLeading) { foot }
                .clipShape(.rect(cornerRadius: 12))
                .overlay(RoundedRectangle(cornerRadius: 12).strokeBorder(.white.opacity(0.1), lineWidth: 1))
        }
        .buttonStyle(TileButton())
        .seriesZoomSource(route)
        .accessibilityLabel(Text(verbatim: show.title))
    }

    private var foot: some View {
        HStack(alignment: .bottom, spacing: Spacing.s16) {
            if !stills.season.poster.isEmpty {
                Picture(stills.season.poster, .poster, radius: 6)
                    .frame(width: 56)
            }
            VStack(alignment: .leading, spacing: Spacing.s4) {
                TitleArt(
                    logo: stills.show.logo,
                    title: stills.show.title,
                    variant: .tile,
                    box: pose == .wide ? CGSize(width: 220, height: 52) : CGSize(width: 180, height: 44),
                    lines: 1
                )
                MetaRow(items: stills.show.metaItems)
            }
        }
        .padding(pose == .wide ? Spacing.s20 : Spacing.s16)
    }
}
