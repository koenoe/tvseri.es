import Core
import SwiftUI

/// Theme (the web's `ThemeTiles` in `THEME_GRID`): the first the big one.
/// Closed and held tall two columns 10 apart, the first across both at 132
/// and the rest 172 tall; open wide `2fr 1fr 1fr` over two rows of 252, 16
/// apart, the first down both rows.
struct ThemeGrid: View {
    let tiles: [Discover.Tile]

    @Environment(\.pose) private var pose

    var body: some View {
        ThemeLayout(wide: pose == .wide) {
            ForEach(Array(tiles.enumerated()), id: \.element.id) { index, tile in
                HubTile(tile: tile, size: index == 0 ? .big : .small, calmGlyph: LandingKind.theme.calmGlyph)
            }
        }
    }
}

struct ThemeLayout: Layout {
    let wide: Bool

    func sizeThatFits(proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) -> CGSize {
        let width = proposal.width ?? 0
        return CGSize(width: width, height: frames(width, count: subviews.count).map(\.maxY).max() ?? 0)
    }

    func placeSubviews(in bounds: CGRect, proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) {
        for (subview, frame) in zip(subviews, frames(bounds.width, count: subviews.count)) {
            subview.place(at: CGPoint(x: bounds.minX + frame.minX, y: bounds.minY + frame.minY), proposal: ProposedViewSize(frame.size))
        }
    }

    func frames(_ width: CGFloat, count: Int) -> [CGRect] {
        guard count > 0 else { return [] }
        if wide {
            let gap: CGFloat = 16
            let row: CGFloat = 252
            let unit = max(0, width - 2 * gap) / 4
            let rows = max(2, Int((Double(count - 1) / 2).rounded(.up)))
            var frames = [CGRect(x: 0, y: 0, width: 2 * unit, height: CGFloat(rows) * row + CGFloat(rows - 1) * gap)]
            for index in 0..<(count - 1) {
                let column = CGFloat(index % 2)
                let line = CGFloat(index / 2)
                frames.append(CGRect(x: 2 * unit + gap + column * (unit + gap), y: line * (row + gap), width: unit, height: row))
            }
            return frames
        }
        let gap: CGFloat = 10
        let column = max(0, width - gap) / 2
        var frames = [CGRect(x: 0, y: 0, width: width, height: 132)]
        for index in 0..<(count - 1) {
            let x = CGFloat(index % 2) * (column + gap)
            let y = 132 + gap + CGFloat(index / 2) * (172 + gap)
            frames.append(CGRect(x: x, y: y, width: column, height: 172))
        }
        return frames
    }
}
