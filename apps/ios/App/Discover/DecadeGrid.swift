import Core
import SwiftUI

/// Decade (the web's `DecadeGrid`), oldest first everywhere. Closed and
/// held tall a row that opens at now and swipes back in time, each door
/// under its era on one ruler ("now" at its far end), 2020s wider. Open
/// wide the year axis over a grid of two columns of two and 2020s the tall
/// third. One tree: the same doors in `DecadeLayout`, a row or the grid.
struct DecadeGrid: View {
    let decade: Discover.Decade

    @Environment(\.pose) private var pose
    @State private var width: CGFloat = 0

    var body: some View {
        let wide = pose == .wide
        VStack(alignment: .leading, spacing: 0) {
            if wide {
                DecadeAxis(labels: decade.axis)
                    .padding(.horizontal, Spacing.page)
                    .padding(.bottom, 14)
            }
            EdgeRow(spacing: DurationRow.gap, opensAtEnd: true, arranged: true, still: wide) {
                DecadeLayout(wide: wide, width: max(0, width - 2 * Spacing.page), widths: decade.cells.map { CGFloat($0.width) }) {
                    ForEach(Array(decade.cells.enumerated()), id: \.element.id) { index, cell in
                        DecadeDoor(cell: cell, joins: index < decade.cells.count - 1, now: decade.now, wide: wide)
                            .recordsSnapshotFrame("decade-door-\(index)")
                    }
                }
            }
            .onGeometryChange(for: CGFloat.self) { $0.size.width } action: { width = $0 }
        }
    }
}

/// A door under its stretch of the ruler (a phone's; open wide the ruler
/// folds away and the door fills its cell).
private struct DecadeDoor: View {
    let cell: Discover.DecadeCell
    let joins: Bool
    let now: String
    let wide: Bool

    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            HubRuler(label: cell.era, join: joins ? DurationRow.gap : 0) {
                if cell.big {
                    Text(verbatim: now)
                        .kitFont(.caption, weight: .medium, size: 12, lineHeight: 16)
                        .foregroundStyle(.white.opacity(0.72))
                        .padding(.bottom, 5)
                }
            }
            .frame(height: wide ? 0 : nil, alignment: .top)
            .opacity(wide ? 0 : 1)
            HubTile(tile: cell.tile, size: cell.big ? .big : .small, calmGlyph: LandingKind.decade.calmGlyph)
        }
    }
}

/// The year axis over the grid (the web's `YearAxis`): each column's span,
/// a 13 pt calendar and its label over a 4 pt white/14 bar.
private struct DecadeAxis: View {
    let labels: [String]

    var body: some View {
        DecadeColumns(spacing: Spacing.s16) {
            ForEach(labels, id: \.self) { label in
                VStack(alignment: .leading, spacing: Spacing.s8) {
                    HStack(spacing: Spacing.iconGap) {
                        GlyphIcon(glyph: .calendar13, size: 13, textStyle: .footnote)
                        Text(verbatim: label)
                            .kitFont(.meta, weight: .medium)
                            .lineLimit(1)
                    }
                    .foregroundStyle(.white.opacity(0.8))
                    RoundedRectangle(cornerRadius: 2)
                        .fill(.white.opacity(0.14))
                        .frame(height: 4)
                }
            }
        }
        .accessibilityHidden(true)
    }
}

/// `grid-cols-[1fr_1fr_2fr]`: the axis's three spans over the grid's columns.
private struct DecadeColumns: Layout {
    let spacing: CGFloat

    func sizeThatFits(proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) -> CGSize {
        let widths = columns(proposal.width ?? 0, count: subviews.count)
        let height = zip(subviews, widths).map { $0.sizeThatFits(ProposedViewSize(width: $1, height: nil)).height }.max() ?? 0
        return CGSize(width: proposal.width ?? 0, height: height)
    }

    func placeSubviews(in bounds: CGRect, proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) {
        var x = bounds.minX
        for (subview, width) in zip(subviews, columns(bounds.width, count: subviews.count)) {
            subview.place(at: CGPoint(x: x, y: bounds.minY), proposal: ProposedViewSize(width: width, height: bounds.height))
            x += width + spacing
        }
    }

    private func columns(_ width: CGFloat, count: Int) -> [CGFloat] {
        let unit = max(0, width - 2 * spacing) / 4
        return (0..<count).map { $0 == count - 1 ? 2 * unit : unit }
    }
}

/// The doors as a phone's row (each its width: 150, 220 for the newest; 10
/// apart; 30 of ruler over 150 of door) or, open wide, the web's grid:
/// `1fr 1fr 2fr` columns and two rows of 252, 16 apart, the older doors
/// down the first two columns in pairs and the newest the tall third.
struct DecadeLayout: Layout {
    let wide: Bool
    /// The grid's width open wide (a row scrolls, so it has no proposal).
    let width: CGFloat
    /// Each door's width on a phone's row (`decadeWidth`).
    let widths: [CGFloat]

    static let row: CGFloat = 252
    static let gap: CGFloat = 16
    static let phoneDoor: CGFloat = 150

    func sizeThatFits(proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) -> CGSize {
        let frames = frames(subviews)
        let maxX = frames.map(\.maxX).max() ?? 0
        let maxY = frames.map(\.maxY).max() ?? 0
        return CGSize(width: maxX, height: maxY)
    }

    func placeSubviews(in bounds: CGRect, proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) {
        for (subview, frame) in zip(subviews, frames(subviews)) {
            subview.place(
                at: CGPoint(x: bounds.minX + frame.minX, y: bounds.minY + frame.minY),
                proposal: ProposedViewSize(frame.size)
            )
        }
    }

    private func frames(_ subviews: Subviews) -> [CGRect] {
        let count = subviews.count
        guard wide else {
            var x: CGFloat = 0
            return (0..<count).map { index in
                let frame = CGRect(x: x, y: 0, width: index < widths.count ? widths[index] : Self.phoneDoor, height: 30 + Self.phoneDoor)
                x += frame.width + DurationRow.gap
                return frame
            }
        }
        let unit = max(0, width - 2 * Self.gap) / 4
        return (0..<count).map { index in
            if index == count - 1 {
                return CGRect(x: 2 * (unit + Self.gap), y: 0, width: 2 * unit, height: 2 * Self.row + Self.gap)
            }
            let column = CGFloat(index / 2)
            let row = CGFloat(index % 2)
            return CGRect(x: column * (unit + Self.gap), y: row * (Self.row + Self.gap), width: unit, height: Self.row)
        }
    }
}
