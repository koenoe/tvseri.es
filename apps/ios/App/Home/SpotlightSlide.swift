import Core
import SwiftUI

/// One slide: the backdrop under the web's hero shade (spotlight), its glow
/// running on into the page, and the words at the foot: centred between the
/// page margins in portrait, a 560 column on the left open wide (the web's
/// `SLIDE_BODY`).
struct SpotlightSlide: View {
    let tile: Home.Tile
    /// The slide's place in the deck: its zoom source is unique per slide.
    let index: Int
    let insets: EdgeInsets
    /// Open wide, how wide the hook may run before the dots beside it.
    let hookWidth: CGFloat?

    @Environment(\.pose) private var pose
    @Environment(\.spotlightScreenHeight) private var screen

    var body: some View {
        let route = SeriesRoute(id: tile.id, source: "spotlight-\(index)", color: tile.color)
        let alignment: Alignment = pose.spotlightCentred ? .bottom : .bottomLeading
        NavigationLink(value: route) {
            ZStack(alignment: alignment) {
                HeroShade(kind: .spotlight, backdrop: tile.backdrop, color: tile.color, height: pose.spotlightHeight(screen: screen))
                    // The series hero's stretch on a pull down; the words stay put.
                    .elasticHero()
                SpotlightWords(tile: tile, hookWidth: hookWidth)
                    .frame(maxWidth: pose.spotlightWordsWidth ?? .infinity, alignment: pose.spotlightCentred ? .center : .leading)
                    .padding(.leading, Spacing.page + insets.leading)
                    .padding(.trailing, Spacing.page + insets.trailing)
                    .padding(.bottom, pose.spotlightFoot)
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
