import Core
import SwiftUI

/// "Open The Wire" (web's `<ButtonLink>`): defaults to `md` (44 pt, matching
/// web's Stills, wide Binge, and Countdown), `sm` (44 pt, unified with `md`)
/// for Did you know, and `lg` (48 pt, full width, 20 pt icon) for phone Binge
/// (`fill: true`).
struct FeatureOpenButton: View {
    let show: Home.Tile
    let source: String
    /// The answer's "Open The Wire"; the web's words without it.
    var words: String?
    /// Capsule size when not full-width (web's default `<ButtonLink>` is `md`).
    var size: CapsuleSize = .md
    /// Across its card at lg (the web's phone Binge, `max-lg:h-11 w-full`).
    var fill = false

    var body: some View {
        let resolved: CapsuleSize = fill ? .lg : size
        let route = SeriesRoute(id: show.id, source: source, color: show.color, hasAired: show.inferredHasAired())
        NavigationLink(value: route) {
            CapsuleLabel(verbatim: words ?? "Open \(show.title)", glyph: .arrowRight16, size: resolved)
                .frame(maxWidth: fill ? .infinity : nil)
        }
        .buttonStyle(.borderedCapsule(resolved))
        .seriesZoomSource(route)
    }
}
