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
            // The icon 8 before the words (`k-btn` gap).
            HStack(spacing: Spacing.s8) {
                GlyphIcon(glyph: .arrowRight16)
                    .accessibilityHidden(true)
                Text(verbatim: words ?? "Open \(show.title)")
            }
            .lineLimit(1)
        }
        .buttonStyle(.borderedCapsule())
    }
}
