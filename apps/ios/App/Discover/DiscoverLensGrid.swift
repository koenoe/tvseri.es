import Core
import SwiftUI

/// A lens's tiles as the board draws them (`D-refined`): the first full
/// width and 190 tall, the rest two to a row, 118 tall, the pose's gutter
/// apart. Genre's tiles take the same grid without a lead. A failed lens
/// keeps a grid's room with Try again over it.
struct DiscoverLensGrid: View {
    let tiles: [Discover.Tile]
    let calmGlyph: Glyph
    var leads = true
    var failed = false
    var title = ""
    let retry: () -> Void

    @Environment(\.pose) private var pose

    static let leadHeight: CGFloat = 190
    static let tileHeight: CGFloat = 118

    var body: some View {
        if failed {
            ZStack {
                Ghost(shape: RoundedRectangle(cornerRadius: 14), look: .failed)
                RetryLine(message: .homeSectionUnavailable(title), retry: retry)
                    .padding(.horizontal, Spacing.s16)
            }
            .frame(height: Self.leadHeight + Self.tileHeight + pose.gutter)
        } else {
            VStack(spacing: pose.gutter) {
                if leads, let first = tiles.first {
                    DiscoverTile(tile: first, lead: true, height: Self.leadHeight, calmGlyph: calmGlyph)
                }
                Grid(horizontalSpacing: pose.gutter, verticalSpacing: pose.gutter) {
                    ForEach(Array(pairs.enumerated()), id: \.offset) { _, pair in
                        GridRow {
                            ForEach(pair) { tile in
                                DiscoverTile(tile: tile, height: Self.tileHeight, calmGlyph: calmGlyph)
                            }
                            if pair.count == 1 {
                                Color.clear.frame(height: Self.tileHeight)
                            }
                        }
                    }
                }
            }
        }
    }

    private var pairs: [[Discover.Tile]] {
        let rest = leads ? Array(tiles.dropFirst()) : tiles
        return stride(from: 0, to: rest.count, by: 2).map { Array(rest[$0..<min($0 + 2, rest.count)]) }
    }
}
