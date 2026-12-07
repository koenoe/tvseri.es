import Artwork
import Core
import SwiftUI

/// One episode still (the board's `k-still`): r12, a fade from the foot
/// (black 55% to clear at half), "E01" in caption 500 8 in and 4 up. It
/// opens the series.
struct StillTile: View {
    let still: Home.Feature.Stills.Still
    let show: Home.Tile
    let seasonNumber: Int

    var body: some View {
        let route = SeriesRoute(
            id: show.id,
            source: "\(StillsCard.source)-\(still.episodeNumber)",
            color: show.color,
            season: seasonNumber,
            episode: still.episodeNumber
        )
        NavigationLink(value: route) {
            Picture(still.image, .hero, slot: .still)
                .background(.white.opacity(0.06))
                .overlay {
                    LinearGradient(colors: [.black.opacity(0.55), .black.opacity(0)], startPoint: .bottom, endPoint: .center)
                }
                .overlay(alignment: .bottomLeading) {
                    Text(verbatim: still.code)
                        .kitFont(.caption, weight: .medium)
                        .monospacedDigit()
                        .foregroundStyle(.white)
                        .padding(.leading, Spacing.s8)
                        .padding(.bottom, Spacing.s4)
                }
                .clipShape(.rect(cornerRadius: 12))
        }
        .buttonStyle(TileButton())
        .seriesZoomSource(route)
        .seriesContextMenu(in: .rect(cornerRadius: 12))
        .accessibilityLabel(Text(verbatim: still.label))
    }
}
