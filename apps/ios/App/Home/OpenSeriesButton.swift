import Core
import SwiftUI

/// "Open The Wire" (the web's `<ButtonLink>`) on a Home card, 44 pt either
/// way: outlined on the stills and the Countdown, the white primary on
/// What's on.
struct OpenSeriesButton: View {
    let show: Home.Tile
    let source: String
    /// The answer's "Open The Wire".
    let words: String
    var primary = false

    var body: some View {
        let route = SeriesRoute(id: show.id, source: source, color: show.color, hasAired: show.inferredHasAired())
        let link = NavigationLink(value: route) {
            CapsuleLabel(verbatim: words, glyph: .arrowRight16)
        }
        Group {
            if primary {
                link.buttonStyle(.primaryCapsule(.sm, leadingIcon: true, fullWidth: false))
            } else {
                link.buttonStyle(.borderedCapsule(.md))
            }
        }
        .seriesZoomSource(route)
    }
}
