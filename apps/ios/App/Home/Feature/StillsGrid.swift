import Core
import SwiftUI

/// The season's stills (`StillsRows`), 8 apart. Open wide the rows share
/// the season picture's height, so their foot is level with its foot (the
/// board's 4 × 3 of 69.7 beside 225); closed and held tall each still is
/// 16:9.
struct StillsGrid: View {
    let stills: [Home.Feature.Stills.Still]
    let show: Home.Tile
    let seasonNumber: Int
    /// Open wide, the season picture's height; nil under it.
    let height: CGFloat?

    var body: some View {
        let rows = height == nil ? StillsRows.under(stills.count) : StillsRows.beside(stills.count)
        let starts = rows.indices.map { rows.prefix($0).reduce(0, +) }
        VStack(spacing: Spacing.s8) {
            ForEach(rows.indices, id: \.self) { row in
                HStack(spacing: Spacing.s8) {
                    ForEach(stills[starts[row]..<min(starts[row] + rows[row], stills.count)]) { still in
                        tile(still)
                    }
                }
                .frame(height: rowHeight(rows: rows.count))
            }
        }
    }

    @ViewBuilder private func tile(_ still: Home.Feature.Stills.Still) -> some View {
        if height == nil {
            StillTile(still: still, show: show, seasonNumber: seasonNumber)
                .aspectRatio(16 / 9, contentMode: .fit)
                .frame(maxWidth: .infinity)
        } else {
            StillTile(still: still, show: show, seasonNumber: seasonNumber)
                .frame(maxWidth: .infinity, maxHeight: .infinity)
        }
    }

    private func rowHeight(rows: Int) -> CGFloat? {
        guard let height, rows > 0 else { return nil }
        return (height - Spacing.s8 * CGFloat(rows - 1)) / CGFloat(rows)
    }
}
