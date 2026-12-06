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
    /// Closed, the page control sits 12 under the words (the board's stack):
    /// they keep its height; 0 open.
    let pagesRoom: CGFloat
    /// Open, how wide the hook may run before the dots beside it.
    let hookWidth: CGFloat?

    @Environment(\.pose) private var pose

    var body: some View {
        let route = SeriesRoute(id: tile.id, source: "spotlight-\(index)", color: tile.color)
        NavigationLink(value: route) {
            ZStack(alignment: .bottomLeading) {
                HeroShade(kind: .spotlight, backdrop: tile.backdrop, color: tile.color, height: pose.spotlightHeight)
                    // The series hero's stretch on a pull down; the words stay put.
                    .elasticHero()
                SpotlightWords(tile: tile, hookWidth: hookWidth)
                    .frame(maxWidth: pose.spotlightWordsWidth, alignment: .leading)
                    .padding(.leading, Spacing.page + insets.leading)
                    .padding(.trailing, Spacing.page + insets.trailing)
                    .padding(.bottom, pose.spotlightFoot + (pagesRoom > 0 ? pagesRoom + Spacing.s12 : 0))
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
