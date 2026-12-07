import Core
import SwiftUI

/// "Open The Wire" (the boards' `k-btn k-sm k-borderedbtn`, the web's
/// ButtonLink): a bordered capsule that pushes the series, zooming out of
/// `route`'s source, the arrow leading as the board draws it.
struct FeatureOpenButton: View {
    let show: Home.Tile
    let source: String
    /// The answer's "Open The Wire"; the web's words without it.
    var words: String?

    var body: some View {
        NavigationLink(value: SeriesRoute(id: show.id, source: source, color: show.color)) {
            Label {
                Text(verbatim: words ?? "Open \(show.title)")
                    .kitFont(.bodySm, weight: .medium)
            } icon: {
                GlyphIcon(glyph: .arrowRight16)
                    .accessibilityHidden(true)
            }
            .lineLimit(1)
        }
        .buttonStyle(.bordered)
        .buttonBorderShape(.capsule)
        .tint(.white)
    }
}
