import Core
import SwiftUI

/// "Open The Wire" (the boards' `k-btn k-sm k-borderedbtn`, the web's
/// ButtonLink): a bordered capsule that pushes the series, zooming out of
/// `route`'s source. The web's arrow has no `Glyph` yet, so the words stand
/// alone until the set gains it.
struct FeatureOpenButton: View {
    let show: Home.Tile
    let source: String

    var body: some View {
        NavigationLink(value: SeriesRoute(id: show.id, source: source, color: show.color)) {
            // The web's words; the app is English only (DESIGN.md).
            Text(verbatim: "Open \(show.title)")
                .kitFont(.bodySm, weight: .medium)
                .lineLimit(1)
        }
        .buttonStyle(.bordered)
        .buttonBorderShape(.capsule)
        .tint(.white)
    }
}
