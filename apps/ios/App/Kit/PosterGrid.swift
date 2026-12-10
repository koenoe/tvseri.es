import Core
import SwiftUI

/// Posters in a grid at the page's width (a landing's "All" grid, the
/// web's `LandingShowGrid`): three across closed, four held tall, six open
/// wide, the pose's gutter apart, each the shared poster tile.
struct PosterGrid: View {
    let items: [PosterRow.Item]
    let source: String

    @Environment(\.pose) private var pose
    @Environment(AppModel.self) private var model: AppModel?
    @State private var width: CGFloat = 0

    var body: some View {
        let watched = model?.homeViewer.watchedIds ?? []
        let columns = Self.columns(pose)
        let tileWidth = max(0, (width - CGFloat(columns - 1) * pose.gutter) / CGFloat(columns))
        LazyVGrid(
            columns: Array(repeating: GridItem(.fixed(tileWidth), spacing: pose.gutter, alignment: .top), count: columns),
            alignment: .leading,
            spacing: pose.gutter
        ) {
            ForEach(items) { item in
                PosterTile(
                    id: item.id,
                    poster: item.poster,
                    title: item.title,
                    source: source,
                    color: item.color,
                    hasAired: item.hasAired,
                    isWatched: watched.contains(item.id),
                    width: tileWidth
                )
            }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .onGeometryChange(for: CGFloat.self) { $0.size.width } action: { width = $0 }
    }

    static func columns(_ pose: Pose) -> Int {
        switch pose {
        case .closed: 3
        case .tall: 4
        case .wide: 6
        }
    }
}
