import Core
import SwiftUI

/// New this week (Home · every other section, 5; the web's
/// `NewThisWeekRow`): a poster row whose first tile, the lead, is a backdrop
/// as tall as the posters, its meta line under it; the rest are plain
/// posters. Without a backdrop on the first series there is no lead and
/// every tile is a poster.
struct NewThisWeekRow: View {
    let items: [Home.Tile]

    @Environment(\.pose) private var pose
    @State private var width: CGFloat = 0

    var body: some View {
        let lead = items.first.flatMap { $0.backdrop.isEmpty ? nil : $0 }
        let posters = lead == nil ? items : Array(items.dropFirst())
        EdgeRow {
            if let lead {
                LeadTile(tile: lead, size: leadSize)
            }
            ForEach(posters) { tile in
                PosterTile(id: tile.id, poster: tile.poster, title: tile.title, source: Self.source, color: tile.color)
            }
        }
        // The visible width: the row runs under the bar, the peek must not.
        .onGeometryChange(for: CGFloat.self) { proxy in
            proxy.size.width - proxy.safeAreaInsets.leading - proxy.safeAreaInsets.trailing
        } action: { width = $0 }
    }

    static let source = "new-this-week"

    /// The web's `LEAD_WIDTH` / `LEAD_HEIGHT`: 16:9 at the posters' height
    /// (8/3 of a poster's width: 501 × 282 open wide), narrower where that
    /// would hide the poster after it, so the next one still peeks 24 past
    /// the gap inside the visible width.
    private var leadSize: CGSize {
        let height = pose.posterWidth * 3 / 2
        let full = pose.posterWidth * 8 / 3
        let room = width - Spacing.page - pose.gutter - Spacing.s24
        return CGSize(width: width > 0 ? min(full, room) : full, height: height)
    }
}
