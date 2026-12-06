import Core
import SwiftUI

/// "Open {series}": the toy's one white primary (the boards' `k-primary`
/// with the arrow), pushing the series with its colour as the ground.
struct ToyOpenButton: View {
    let id: Int
    let title: String
    var color = ""
    let source: String
    /// The server's "Open The Wire".
    var words: String?

    var body: some View {
        NavigationLink(value: SeriesRoute(id: id, source: source, color: color)) {
            Label {
                Text(verbatim: words ?? ToyWords.open(title))
            } icon: {
                GlyphIcon(glyph: .arrowRight16)
                    .accessibilityHidden(true)
            }
        }
        .buttonStyle(.primaryCapsule)
        .fixedSize()
    }
}
