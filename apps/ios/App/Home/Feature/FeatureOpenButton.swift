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
    /// Across its card at lg (the web's phone Binge, `max-lg:h-11 w-full`);
    /// its own width at sm otherwise.
    var fill = false

    var body: some View {
        NavigationLink(value: SeriesRoute(id: show.id, source: source, color: show.color)) {
            // The icon 8 before the words (`k-btn` gap).
            HStack(spacing: Spacing.s8) {
                GlyphIcon(glyph: .arrowRight16)
                    .accessibilityHidden(true)
                Text(verbatim: words ?? "Open \(show.title)")
            }
            .lineLimit(1)
            .frame(maxWidth: fill ? .infinity : nil)
        }
        .buttonStyle(.borderedCapsule(fill ? .lg : .sm))
    }
}
