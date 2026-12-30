import Core
import SwiftUI

/// Duration (the web's `DurationRow`): four lengths on one ruler, shortest
/// first, a wider door for a longer watch, then the ended series apart past
/// a hairline. The phone's row in every pose of the Duo (the web lays it
/// out by share from 1024): each door its own width, 172 tall, 10 apart,
/// the next cut at the screen's edge.
struct DurationRow: View {
    let cells: [Discover.DurationCell]

    /// Read by `Layout`s too, which SwiftUI may run off the main thread
    nonisolated static let gap: CGFloat = 10
    static let height: CGFloat = 172

    var body: some View {
        let lengths = cells.filter { !$0.apart }
        let ended = cells.first(where: \.apart)
        EdgeRow(spacing: Self.gap, pictures: .none) {
            ForEach(Array(lengths.enumerated()), id: \.element.id) { index, cell in
                let last = index == lengths.count - 1
                door(cell, lead: index == 0) {
                    HubRuler(label: cell.range, leading: index == 0 ? .clock13 : nil, join: last ? 0 : Self.gap) {
                        if last {
                            GlyphIcon(glyph: .chevronRight13, size: 11, textStyle: .caption)
                                .foregroundStyle(.white.opacity(0.6))
                                .offset(x: 1, y: 6)
                        }
                    }
                }
            }
            if let ended {
                Rectangle()
                    .fill(.white.opacity(0.1))
                    .frame(width: 1, height: Self.height)
                    .padding(.top, 30)
                    .accessibilityHidden(true)
                door(ended) {
                    HubRuler(label: ended.range, leading: .check13, off: true)
                }
            }
        }
    }

    private func door(_ cell: Discover.DurationCell, lead: Bool = false, @ViewBuilder ruler: () -> some View) -> some View {
        VStack(alignment: .leading, spacing: 0) {
            ruler()
            HubTile(tile: cell.tile, size: .compact, deck: .phone, calmGlyph: LandingKind.duration.calmGlyph)
                .frame(height: Self.height)
        }
        .frame(width: cell.width)
        .recordsSnapshotFrame(lead ? "lead-row-duration" : "")
    }
}
