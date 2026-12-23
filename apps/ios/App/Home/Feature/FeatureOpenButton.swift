import Core
import SwiftUI

/// "Open The Wire" (web's `<ButtonLink>`): defaults to `md` (44 pt, matching
/// web's Stills and Countdown), `sm` (44 pt, unified with `md`) for Did you
/// know.
struct FeatureOpenButton: View {
    let show: Home.Tile
    let source: String
    /// The answer's "Open The Wire"; the web's words without it.
    var words: String?
    var size: CapsuleSize = .md

    var body: some View {
        let route = SeriesRoute(id: show.id, source: source, color: show.color, hasAired: show.inferredHasAired())
        NavigationLink(value: route) {
            CapsuleLabel(verbatim: words ?? "Open \(show.title)", glyph: .arrowRight16, size: size)
        }
        .buttonStyle(.borderedCapsule(size))
        .seriesZoomSource(route)
    }
}
