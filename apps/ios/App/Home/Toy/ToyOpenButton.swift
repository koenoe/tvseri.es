import Core
import SwiftUI

/// "Open {series}": the toy's one white primary (`ButtonLink size="sm"
/// variant="primary"`), pushing the series with its colour as the ground.
/// Uses `sm` (36 pt) so it matches companion bordered capsules (`Watchlist`,
/// `Another pair`) in height, padding and icon spacing.
struct ToyOpenButton: View {
    let id: Int
    let title: String
    var color = ""
    let source: String
    /// The server's "Open The Wire".
    var words: String?

    var body: some View {
        NavigationLink(value: SeriesRoute(id: id, source: source, color: color)) {
            CapsuleLabel(verbatim: words ?? ToyWords.open(title), glyph: .arrowRight16)
        }
        .buttonStyle(.primaryCapsule(.sm, leadingIcon: true, fullWidth: false))
    }
}
