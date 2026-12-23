import Core
import SwiftUI

/// "Open The Wire" (the web's `<ButtonLink>`) on the stills and the
/// Countdown: outlined, 44 pt.
struct OpenSeriesButton: View {
    let show: Home.Tile
    let source: String
    /// The answer's "Open The Wire".
    let words: String

    var body: some View {
        let route = SeriesRoute(id: show.id, source: source, color: show.color, hasAired: show.inferredHasAired())
        NavigationLink(value: route) {
            CapsuleLabel(verbatim: words, glyph: .arrowRight16)
        }
        .buttonStyle(.borderedCapsule(.md))
        .seriesZoomSource(route)
    }
}
