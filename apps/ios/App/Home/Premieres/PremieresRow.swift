import Artwork
import Core
import SwiftUI

/// Premieres (the web's `PremieresRow`): upright tickets, the nearest big
/// premiere first and wide, then by day; without one, all small.
struct PremieresRow: View {
    let items: [Home.Tile]

    @Environment(\.pose) private var pose
    @Environment(\.dynamicTypeSize) private var typeSize
    @State private var width: CGFloat = 0

    static let source = "premieres"

    var body: some View {
        // The widest until it's measured, before the first frame.
        let layout = PremiereTicketLayout(row: width > 0 ? width - Spacing.page : .infinity, pose: pose, typeSize: typeSize)
        let pictures = RowPictures(items) { tile in
            guard tile.lead else { return [.init(tile.poster, .poster)] }
            let mark = layout.hasService ? tile.network?.wordmark?.src : nil
            return [.init(tile.backdrop, .card), .init(tile.logo, .logo), .init(mark ?? "", .logo)]
        }
        EdgeRow(spacing: PremiereTicketLayout.gap, pictures: pictures) {
            ForEach(items) { tile in
                PremiereTicket(tile: tile, layout: layout)
            }
        }
        // From the page's edge to the bar, so the next ticket peeks clear of it.
        .onGeometryChange(for: CGFloat.self) { proxy in
            proxy.size.width - proxy.safeAreaInsets.leading
        } action: { width = $0 }
    }
}
