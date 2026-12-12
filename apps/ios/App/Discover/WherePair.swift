import Artwork
import Core
import SwiftUI

/// Where (the web's `WherePair`): Country beside Language. Closed and held
/// tall two short lists with a hairline between (Letterboxd's "Browse by"),
/// their rows level across the columns, each ending in its "All" row. Open
/// wide each half heads its own grid of three, the lead across it, with its
/// "All" pill in the head. One tree: the same parts in `WhereLayout`, each
/// drawn as its pose's row or tile.
struct WherePair: View {
    let halves: [Discover.WhereHalf]

    @Environment(\.pose) private var pose

    var body: some View {
        let wide = pose == .wide
        let pair = Array(halves.prefix(2))
        // Open wide the "All" is the head's pill, so no row is given; a
        // phone's rows only when each half has its index to open.
        let alls = !wide && pair.allSatisfy { DiscoverRoute($0.all.target) != nil }
        WhereLayout(wide: wide, counts: pair.map(\.tiles.count), alls: alls) {
            ForEach(pair) { half in
                WhereHead(half: half, wide: wide)
            }
            ForEach(Array(pair.enumerated()), id: \.element.id) { side, half in
                ForEach(Array(half.tiles.enumerated()), id: \.element.id) { index, tile in
                    WhereDoor(tile: tile, lead: index == 0, glyph: half.glyph, wide: wide)
                        .recordsSnapshotFrame("where-door-\(side)-\(index)")
                }
            }
            if alls {
                ForEach(pair) { half in
                    WhereAll(all: half.all)
                }
            }
            Rectangle()
                .fill(.white.opacity(wide ? 0 : 0.08))
                .accessibilityHidden(true)
        }
    }
}

extension Discover.WhereHalf {
    /// Its mark (`SECTION_GLYPHS`): the head's and a calm tile's.
    var glyph: Glyph { all.target.kind.calmGlyph }
}

private struct WhereHead: View {
    let half: Discover.WhereHalf
    let wide: Bool

    var body: some View {
        HStack(spacing: Spacing.s12) {
            HStack(spacing: Spacing.iconGap) {
                GlyphIcon(glyph: half.glyph, size: wide ? 15 : 14, textStyle: .subheadline)
                    .accessibilityHidden(true)
                Text(verbatim: half.title)
                    .kitFont(.body, weight: .semibold, size: wide ? 16 : 15, lineHeight: wide ? 28 : 20)
                    .lineLimit(1)
            }
            .foregroundStyle(.white)
            .accessibilityAddTraits(.isHeader)
            Spacer(minLength: 0)
            if wide {
                HubRowLink(label: half.all.label, target: half.all.target)
            }
        }
        .frame(minHeight: 28)
    }
}

/// A country or language: a phone's row (a 40 pt picture, its name and
/// count over a white/7 rule) or, open wide, a hub tile.
private struct WhereDoor: View {
    let tile: Discover.Tile
    let lead: Bool
    let glyph: Glyph
    let wide: Bool

    var body: some View {
        if wide {
            HubTile(tile: tile, size: lead ? .big : .compact, calmGlyph: glyph)
        } else if let route = DiscoverRoute(tile.target) {
            NavigationLink(value: route) {
                HStack(spacing: 10) {
                    thumbnail
                    VStack(alignment: .leading, spacing: 0) {
                        Text(verbatim: tile.name)
                            .kitFont(.bodySm, weight: .semibold, size: 13.5, lineHeight: 18)
                            .foregroundStyle(.white)
                        Text(verbatim: tile.line)
                            .kitFont(.caption, size: 12, lineHeight: 16)
                            .foregroundStyle(.white.opacity(0.6))
                            .lineLimit(1)
                    }
                    .frame(maxWidth: .infinity, alignment: .leading)
                }
                .padding(.vertical, Spacing.s8)
                .frame(maxWidth: .infinity, minHeight: 56, alignment: .leading)
                .overlay(alignment: .top) { Rectangle().fill(.white.opacity(0.07)).frame(height: 1) }
                .contentShape(.rect)
            }
            .buttonStyle(TileButton())
            .accessibilityLabel(Text(verbatim: tile.name))
            .accessibilityValue(Text(verbatim: tile.line))
        }
    }

    private var thumbnail: some View {
        ZStack {
            Color.white.opacity(0.06)
            if !tile.image.isEmpty {
                // `.hero` fills the square; `.tile` fits 16:9 inside it and
                // its own 12 pt corners round the short picture into a pill.
                Picture(tile.image, .hero, slot: .still, focus: tile.focus.alignment)
                    .saturation(0.8)
            }
        }
        .frame(width: 40, height: 40)
        .clipShape(.rect(cornerRadius: 8))
        .overlay(RoundedRectangle(cornerRadius: 8).strokeBorder(.white.opacity(0.1), lineWidth: 1))
        .accessibilityHidden(true)
    }
}

/// A phone's last row, "→ All countries"; open wide it is the head's pill.
private struct WhereAll: View {
    let all: LandingChip

    var body: some View {
        if let route = DiscoverRoute(all.target) {
            NavigationLink(value: route) {
                HStack(spacing: Spacing.s8) {
                    GlyphIcon(glyph: .arrowRight16, size: 14, textStyle: .footnote)
                        .accessibilityHidden(true)
                    Text(verbatim: all.label)
                        .kitFont(.meta, weight: .medium)
                        .lineLimit(1)
                }
                .foregroundStyle(.white.opacity(0.8))
                .frame(maxWidth: .infinity, minHeight: 48, alignment: .leading)
                .overlay(alignment: .top) { Rectangle().fill(.white.opacity(0.07)).frame(height: 1) }
                .contentShape(.rect)
            }
            .buttonStyle(.plain)
        }
    }
}

/// Lays out the pair's parts, in order: the heads, each half's doors, the
/// "All" rows (a phone's, when given) and the hairline. Closed: `1fr 1px 1fr`, 12 either side of
/// the hairline, each line as tall as its taller side (the web's subgrid).
/// Open wide: two columns 32 apart, each a grid of three 12 apart, the lead
/// across it at 230 and the rest 160.
struct WhereLayout: Layout {
    let wide: Bool
    /// Each half's doors.
    let counts: [Int]
    /// The "All" rows are given.
    let alls: Bool

    func sizeThatFits(proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) -> CGSize {
        let width = proposal.width ?? 0
        return CGSize(width: width, height: frames(width, subviews).map(\.maxY).max() ?? 0)
    }

    func placeSubviews(in bounds: CGRect, proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) {
        for (subview, frame) in zip(subviews, frames(bounds.width, subviews)) {
            subview.place(at: CGPoint(x: bounds.minX + frame.minX, y: bounds.minY + frame.minY), proposal: ProposedViewSize(frame.size))
        }
    }

    private func frames(_ width: CGFloat, _ subviews: Subviews) -> [CGRect] {
        let halves = counts.count
        let allRows = alls ? halves : 0
        guard halves > 0, subviews.count == halves + counts.reduce(0, +) + allRows + 1 else {
            return subviews.map { _ in .zero }
        }
        let heads = Array(subviews[0..<halves])
        var doors: [[LayoutSubview]] = []
        var start = halves
        for count in counts {
            doors.append(Array(subviews[start..<(start + count)]))
            start += count
        }
        let alls = Array(subviews[start..<(start + allRows)])
        let gap: CGFloat = wide ? 32 : 12
        let rule: CGFloat = wide ? 0 : 1
        // Between two columns: 32 open wide; closed the hairline and 12 either side.
        let between = wide ? gap : 2 * gap + rule
        let columnWidth = max(0, width - CGFloat(halves - 1) * between) / CGFloat(halves)
        let x = (0..<halves).map { CGFloat($0) * (columnWidth + between) }
        let fit = { (view: LayoutSubview) in view.sizeThatFits(ProposedViewSize(width: columnWidth, height: nil)).height }

        var headFrames: [CGRect] = []
        let headHeight = heads.map(fit).max() ?? 0
        for index in 0..<halves {
            headFrames.append(CGRect(x: x[index], y: 0, width: columnWidth, height: headHeight))
        }
        var y = headHeight + (wide ? 14 : 4)
        var doorFrames: [[CGRect]] = doors.map { _ in [] }
        var allFrames: [CGRect]
        if wide {
            var bottom = y
            for index in 0..<halves {
                let third = max(0, columnWidth - 2 * 12) / 3
                var rowY = y
                for place in doors[index].indices {
                    if place == 0 {
                        doorFrames[index].append(CGRect(x: x[index], y: rowY, width: columnWidth, height: 230))
                        rowY += 230 + 12
                    } else {
                        let slot = (place - 1) % 3
                        let line = CGFloat((place - 1) / 3)
                        doorFrames[index].append(CGRect(x: x[index] + CGFloat(slot) * (third + 12), y: rowY + line * (160 + 12), width: third, height: 160))
                    }
                }
                let lines = CGFloat(((doors[index].count - 1) + 2) / 3)
                bottom = max(bottom, rowY + max(0, lines * (160 + 12) - 12))
            }
            allFrames = []
            y = bottom
        } else {
            let lines = counts.max() ?? 0
            for line in 0..<lines {
                let height = (0..<halves).compactMap { line < doors[$0].count ? fit(doors[$0][line]) : nil }.max() ?? 0
                for index in 0..<halves where line < doors[index].count {
                    doorFrames[index].append(CGRect(x: x[index], y: y, width: columnWidth, height: height))
                }
                y += height
            }
            let allHeight = alls.map(fit).max() ?? 0
            allFrames = (0..<allRows).map { CGRect(x: x[$0], y: y, width: columnWidth, height: allHeight) }
            y += allHeight
        }
        let ruleFrame = wide || halves < 2
            ? CGRect.zero
            : CGRect(x: columnWidth + gap, y: 0, width: rule, height: y)
        return headFrames + doorFrames.flatMap { $0 } + allFrames + [ruleFrame]
    }
}
