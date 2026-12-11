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
    @Environment(AppModel.self) private var model: AppModel?
    @State private var width: CGFloat = 0

    var body: some View {
        let watched = model?.homeViewer.watchedIds ?? []
        let lead = items.first.flatMap { $0.backdrop.isEmpty ? nil : $0 }
        let posters = lead == nil ? items : Array(items.dropFirst())
        EdgeRow {
            if let lead {
                LeadTile(tile: lead, size: leadSize, isWatched: watched.contains(lead.id))
            }
            ForEach(posters) { tile in
                PosterTile(id: tile.id, poster: tile.poster, title: tile.title, source: Self.source, color: tile.color, isWatched: watched.contains(tile.id))
            }
        }
        // The row's own width from its leading edge, as the web's `100cqw`:
        // the row runs on under the bar, and so does the peek.
        .onGeometryChange(for: CGFloat.self) { proxy in
            proxy.size.width - proxy.safeAreaInsets.leading
        } action: { width = $0 }
    }

    static let source = "new-this-week"

    /// The web's `LEAD_WIDTH` / `LEAD_HEIGHT`: 16:9 at the posters' height
    /// (8/3 of a poster's width: 373 × 210 closed, 459 × 258 held tall,
    /// 501 × 282 open wide), narrower only where the row is too short for
    /// the next poster to peek 24 past the gap
    /// (`min(tile × 8/3, 100cqw − rowStart − rowGap − 24px)`).
    private var leadSize: CGSize {
        let height = pose.posterWidth * 3 / 2
        let full = pose.posterWidth * 8 / 3
        let room = max(0, width - Spacing.page - pose.gutter - Spacing.s24)
        return CGSize(width: width > 0 ? min(full, room) : full, height: height)
    }
}
