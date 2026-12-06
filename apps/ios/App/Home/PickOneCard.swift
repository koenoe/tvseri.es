import Artwork
import Core
import SwiftUI

/// "Can't decide? Let us pick": one series at a time, its art beside its
/// words open wide, with Roll again stepping through the server's picks.
/// Watchlist comes with the marking slice.
struct PickOneCard: View {
    let items: [Home.Tile]

    @State private var index = 0

    var body: some View {
        if items.indices.contains(index) {
            let tile = items[index]
            let route = SeriesRoute(id: tile.id, source: "pick-one", color: tile.color)
            FoldPanes {
                NavigationLink(value: route) {
                    Picture(tile.backdrop, .tile, slot: .card)
                        .overlay(alignment: .bottomLeading) {
                            if !tile.logo.isEmpty {
                                Picture(tile.logo, .logo)
                                    .frame(width: 160, height: 52)
                                    .padding(Spacing.s16)
                            }
                        }
                }
                .buttonStyle(TileButton())
                .seriesZoomSource(route)
                .seriesContextMenu(in: .rect(cornerRadius: 12))
                .accessibilityLabel(tile.title)
            } trailing: {
                VStack(alignment: .leading, spacing: Spacing.s12) {
                    Text(tile.title)
                        .kitFont(.title2)
                        .foregroundStyle(.white)
                    FlowLayout(spacing: Spacing.s16, lineSpacing: Spacing.s4) {
                        ForEach(Array(tile.facts.enumerated()), id: \.offset) { _, fact in
                            MetaItem(text: fact, glyph: nil)
                        }
                    }
                    if !tile.line.isEmpty {
                        Text(tile.line)
                            .kitFont(.bodySm)
                            .foregroundStyle(.white.opacity(0.8))
                    }
                    if items.count > 1 {
                        Button {
                            withAnimation(.snappy) { index = (index + 1) % items.count }
                        } label: {
                            Label { Text(.rollAgain) } icon: { Image(systemName: "dice") }
                                .kitFont(.bodySm, weight: .medium)
                        }
                        .buttonStyle(.bordered)
                        .buttonBorderShape(.capsule)
                        .tint(.white)
                    }
                }
            }
        }
    }
}
