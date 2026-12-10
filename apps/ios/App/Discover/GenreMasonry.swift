import Core
import SwiftUI

/// Genre (the web's `GenreMasonry`): rows whose tiles' widths follow
/// √(series count), packed on the server for a phone and from 768. Each
/// row is a flex row: a tile's share of the row is its weight, never under
/// its name's room; one that can't fit wraps onto a line of its own.
struct GenreMasonry: View {
    let genre: Discover.Genre

    @Environment(\.pose) private var pose

    var body: some View {
        let wide = pose == .wide
        let rows = genre.packed(wide: wide)
        let places = rows.flatMap { $0 }
        GenreLayout(rows: rows.map { $0.map(\.place) }, gap: wide ? 12 : 10, height: wide ? 112 : 80) {
            ForEach(places) { packed in
                GenreTile(tile: packed.tile)
            }
        }
    }
}

/// A genre's door: its name and count on white/4, 80 tall (112 open wide).
private struct GenreTile: View {
    let tile: Discover.Tile

    @Environment(\.pose) private var pose

    var body: some View {
        let wide = pose == .wide
        let radius: CGFloat = wide ? 14 : 12
        if let route = DiscoverRoute(tile.target) {
            NavigationLink(value: route) {
                VStack(alignment: .leading, spacing: Spacing.iconGap) {
                    Text(verbatim: tile.name)
                        .kitFont(.body, weight: .semibold, size: wide ? 16 : 15, lineHeight: wide ? 24 : 20)
                        .foregroundStyle(.white)
                        .lineLimit(2)
                    if !tile.line.isEmpty {
                        HStack(spacing: Spacing.iconGap) {
                            if wide {
                                GlyphIcon(glyph: .season13, size: 12, textStyle: .caption)
                                    .accessibilityHidden(true)
                            }
                            Text(verbatim: tile.line)
                                .kitFont(.caption)
                                .lineLimit(1)
                        }
                        .foregroundStyle(.white.opacity(0.6))
                    }
                }
                .padding(.horizontal, wide ? 16 : 12)
                .padding(.vertical, wide ? 14 : 10)
                .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .bottomLeading)
                .background(.white.opacity(0.04), in: .rect(cornerRadius: radius))
                .contentShape(.rect(cornerRadius: radius))
            }
            .buttonStyle(TileButton())
            .accessibilityLabel(Text(verbatim: tile.name))
            .accessibilityValue(Text(verbatim: tile.line))
        }
    }
}

/// The web's rows of `flex: <weight> 1 0; min-width: <min>`, wrapping: a
/// row's tiles share its width by weight after each takes its least room.
struct GenreLayout: Layout {
    let rows: [[Discover.Genre.Place]]
    let gap: CGFloat
    let height: CGFloat

    func sizeThatFits(proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) -> CGSize {
        let width = proposal.width ?? 0
        return CGSize(width: width, height: frames(width).map(\.maxY).max() ?? 0)
    }

    func placeSubviews(in bounds: CGRect, proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) {
        for (subview, frame) in zip(subviews, frames(bounds.width)) {
            subview.place(at: CGPoint(x: bounds.minX + frame.minX, y: bounds.minY + frame.minY), proposal: ProposedViewSize(frame.size))
        }
    }

    func frames(_ width: CGFloat) -> [CGRect] {
        var frames: [CGRect] = []
        var y: CGFloat = 0
        for row in rows {
            for line in Self.wrap(row, width: width, gap: gap) {
                var x: CGFloat = 0
                for size in Self.grow(line, width: width, gap: gap) {
                    frames.append(CGRect(x: x, y: y, width: size, height: height))
                    x += size + gap
                }
                y += height + gap
            }
        }
        return frames
    }

    /// flex-wrap: a tile goes to the next line where its least room doesn't fit.
    static func wrap(_ row: [Discover.Genre.Place], width: CGFloat, gap: CGFloat) -> [[Discover.Genre.Place]] {
        var lines: [[Discover.Genre.Place]] = []
        var line: [Discover.Genre.Place] = []
        var used: CGFloat = 0
        for place in row {
            let need = CGFloat(place.min) + (line.isEmpty ? 0 : gap)
            if !line.isEmpty, used + need > width {
                lines.append(line)
                line = []
                used = 0
            }
            used += CGFloat(place.min) + (line.isEmpty ? 0 : gap)
            line.append(place)
        }
        if !line.isEmpty { lines.append(line) }
        return lines
    }

    /// flex-grow from a basis of 0, each frozen at its min where its share
    /// falls under it (CSS's resolve-flexible-lengths loop).
    static func grow(_ line: [Discover.Genre.Place], width: CGFloat, gap: CGFloat) -> [CGFloat] {
        let free = max(0, width - gap * CGFloat(line.count - 1))
        var frozen = Array(repeating: CGFloat?.none, count: line.count)
        while true {
            let left = free - frozen.compactMap { $0 }.reduce(0, +)
            let weights = line.indices.filter { frozen[$0] == nil }.map { CGFloat(line[$0].weight) }.reduce(0, +)
            var changed = false
            for index in line.indices where frozen[index] == nil {
                let share = weights > 0 ? left * CGFloat(line[index].weight) / weights : 0
                if share < CGFloat(line[index].min) {
                    frozen[index] = CGFloat(line[index].min)
                    changed = true
                }
            }
            if !changed {
                return line.indices.map { index in
                    frozen[index] ?? (weights > 0 ? left * CGFloat(line[index].weight) / weights : 0)
                }
            }
        }
    }
}
