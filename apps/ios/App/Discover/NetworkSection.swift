import Core
import SwiftUI

/// Network (the web's `NetworkSection`): today's network's Essentials card,
/// then the networks. Closed and held tall four logo cards across, as a
/// streaming-service picker; open wide five tiles, All networks the last.
/// Essentials fails alone: its ghost under the failed card, the networks
/// below it stay.
struct NetworkSection: View {
    let network: Discover.Network
    let retry: () async -> Void

    @Environment(\.pose) private var pose

    var body: some View {
        let wide = pose == .wide
        VStack(alignment: .leading, spacing: wide ? Spacing.s16 : 10) {
            if let essentials = network.essentials {
                EssentialsCard(essentials: essentials)
            } else if network.essentialsFailed, let ghost = Self.essentialsGhost {
                EssentialsCard(essentials: ghost)
                    .hidden()
                    .overlay { SectionFailedSlot(title: ghost.title, fills: true, inset: false, retry: retry) }
            }
            NetworkLayout(wide: wide) {
                ForEach(Array(network.tiles.enumerated()), id: \.element.id) { index, tile in
                    NetworkDoor(tile: tile, wide: wide)
                        .recordsSnapshotFrame("network-door-\(index)")
                }
                // All networks: the grid's last tile open wide; a phone's
                // way to it is the head's pill.
                if wide, let more = network.more {
                    NetworkDoor(tile: more, wide: true)
                        .recordsSnapshotFrame("network-door-\(network.tiles.count)")
                }
            }
        }
    }

    /// The placeholder's card, for a failed Essentials' room.
    private static var essentialsGhost: Discover.Essentials? {
        if case let .network(network) = Discover.placeholderBody(.network) { network.essentials } else { nil }
    }
}

/// A network: closed and held tall a logo card (its wordmark 17 tall and
/// its count, no art); open wide a hub tile with the shorter fan.
private struct NetworkDoor: View {
    let tile: Discover.Tile
    let wide: Bool

    var body: some View {
        if wide {
            HubTile(tile: tile, size: .compact, deck: .short, calmGlyph: LandingKind.network.calmGlyph)
        } else if let route = DiscoverRoute(tile.target) {
            NavigationLink(value: route) {
                VStack(spacing: Spacing.s8) {
                    if let wordmark = tile.wordmark, !wordmark.src.isEmpty {
                        LogoMark(network: wordmark.src, name: tile.name, size: CGSize(width: min(17 * wordmark.ratio, 72), height: 17))
                            .kitFont(.meta, weight: .semibold)
                            .modifier(Silhouette(on: wordmark.silhouette))
                    } else {
                        Text(verbatim: tile.name)
                            .kitFont(.meta, weight: .semibold)
                            .lineLimit(1)
                    }
                    Text(verbatim: tile.line)
                        .kitFont(.caption, size: 11.5, lineHeight: 16)
                        .foregroundStyle(.white.opacity(0.6))
                        .lineLimit(1)
                }
                .foregroundStyle(.white)
                .padding(.horizontal, 4)
                .frame(maxWidth: .infinity, maxHeight: .infinity)
                .background(.white.opacity(0.04), in: .rect(cornerRadius: 12))
                .overlay(RoundedRectangle(cornerRadius: 12).strokeBorder(.white.opacity(0.07), lineWidth: 1))
                .contentShape(.rect(cornerRadius: 12))
            }
            .buttonStyle(TileButton())
            .accessibilityLabel(Text(verbatim: tile.name))
            .accessibilityValue(Text(verbatim: tile.line))
        }
    }
}

/// Four logo cards across 8 apart at 80, or open wide five tiles 16 apart
/// at 200: every part it is given, in order (the caller leaves All networks
/// out on a phone, so no part is told apart by its place).
struct NetworkLayout: Layout {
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

    private func frames(_ width: CGFloat, count: Int) -> [CGRect] {
        let columns = wide ? 5 : 4
        let gap: CGFloat = wide ? 16 : 8
        let height: CGFloat = wide ? 200 : 80
        let cell = max(0, width - CGFloat(columns - 1) * gap) / CGFloat(columns)
        return (0..<count).map { index in
            CGRect(
                x: CGFloat(index % columns) * (cell + gap),
                y: CGFloat(index / columns) * (height + gap),
                width: cell,
                height: height
            )
        }
    }
}
