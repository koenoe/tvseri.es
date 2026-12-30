import Artwork
import Core
import SwiftUI

/// New this week (the web's `NewThisWeekRow`): the week's premieres as one
/// row of pictures, all the same size.
struct NewThisWeekRow: View {
    let items: [Home.Tile]

    @Environment(\.pose) private var pose
    @Environment(AppModel.self) private var model: AppModel?
    @State private var width: CGFloat = 0

    static let source = "new-this-week"

    var body: some View {
        let watched = model?.phase == .signedIn ? model?.homeViewer.watchedIds ?? [] : []
        // The widest until it's measured, before the first frame.
        let layout = ReleaseTileLayout(row: width > 0 ? width - Spacing.page : .infinity, pose: pose)
        let pictures = RowPictures(items) { tile in
            [.init(tile.backdrop, .card), .init(tile.poster, .poster), .init(tile.logo, .logo)]
        }
        EdgeRow(pictures: pictures) {
            ForEach(items) { tile in
                ReleaseTile(tile: tile, layout: layout, isWatched: watched.contains(tile.id))
            }
        }
        // From the page's edge to the bar, so the next tile peeks clear of it
        // (310 on the closed Duo).
        .onGeometryChange(for: CGFloat.self) { proxy in
            proxy.size.width - proxy.safeAreaInsets.leading
        } action: { width = $0 }
    }
}
