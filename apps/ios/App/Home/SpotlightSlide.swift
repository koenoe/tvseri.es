import Core
import SwiftUI

/// One slide: the backdrop under the web's hero shade (spotlight), its glow
/// running on into the page, and the words bottom-left: the rank, title
/// art, the meta line, the hook.
struct SpotlightSlide: View {
    let tile: Home.Tile
    /// The slide's place in the deck: its zoom source is unique per slide.
    let index: Int
    let insets: EdgeInsets
    /// Closed, the page control sits under the words: they keep its room.
    let reservesPages: Bool

    @Environment(\.pose) private var pose

    var body: some View {
        let route = SeriesRoute(id: tile.id, source: "spotlight-\(index)", color: tile.color)
        NavigationLink(value: route) {
            ZStack(alignment: .bottomLeading) {
                HeroShade(kind: .spotlight, backdrop: tile.backdrop, color: tile.color, height: pose.spotlightHeight)
                SpotlightWords(tile: tile)
                    .frame(maxWidth: pose.spotlightWordsWidth, alignment: .leading)
                    .padding(.leading, Spacing.page + insets.leading)
                    .padding(.trailing, Spacing.page + insets.trailing)
                    .padding(.bottom, pose.spotlightFoot + (reservesPages ? 26 + Spacing.s12 : 0))
            }
            .contentShape(.rect)
        }
        .buttonStyle(.plain)
        .seriesZoomSource(route)
        .accessibilityElement(children: .combine)
        .accessibilityLabel(tile.title)
        .accessibilityHint(tile.line)
    }
}
