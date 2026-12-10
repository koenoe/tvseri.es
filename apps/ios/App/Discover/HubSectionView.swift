import Core
import SwiftUI

/// One of the hub's sections (the web's `HubSection`): its head, then its
/// shape, 16 under the head closed and held tall and 24 open wide. A
/// failed section keeps its loading ghost's room under the failed card,
/// as the web's `SectionError` over its placeholder.
struct HubSectionView: View {
    let section: Discover.Section
    let retry: () -> Void

    @Environment(\.pose) private var pose

    var body: some View {
        VStack(alignment: .leading, spacing: pose == .wide ? Spacing.s24 : Spacing.s16) {
            head
                .padding(.horizontal, Spacing.page)
            if section.failed {
                HubSectionBody(shape: Discover.placeholderBody(section.kind), retry: retry)
                    .hidden()
                    .overlay { SectionFailedSlot(title: section.title, fills: true, retry: retry) }
                    .accessibilityElement(children: .contain)
            } else {
                HubSectionBody(shape: section.body, retry: retry)
            }
        }
    }

    @ViewBuilder private var head: some View {
        switch section.body {
        case let .network(network) where !section.failed:
            // A phone's way to every network; open wide it's the grid's last tile.
            HubSectionHead(section: section) {
                if pose != .wide {
                    HubRowLink(label: network.all.label, target: network.all.target)
                }
            }
        case let .genre(genre) where pose == .wide:
            HubSectionHead(section: section) {
                HStack(spacing: Spacing.iconGap) {
                    GlyphIcon(glyph: .ruler13, size: 13, textStyle: .footnote)
                        .accessibilityHidden(true)
                    Text(verbatim: genre.note)
                        .kitFont(.meta)
                        .lineLimit(1)
                }
                .foregroundStyle(.white.opacity(0.6))
            }
        default:
            HubSectionHead(section: section)
        }
    }
}

/// A section's shape by its kind.
struct HubSectionBody: View {
    let shape: Discover.Section.Body
    let retry: () -> Void

    var body: some View {
        switch shape {
        case let .duration(cells):
            DurationRow(cells: cells)
        case let .favourites(shows):
            RankedRow(shows: shows)
        case let .goDeeper(cards):
            GoDeeperRow(cards: cards)
        case let .decade(decade):
            DecadeGrid(decade: decade)
        case let .where(halves):
            WherePair(halves: halves)
                .padding(.horizontal, Spacing.page)
        case let .network(network):
            NetworkSection(network: network, retry: retry)
        case let .theme(tiles):
            ThemeGrid(tiles: tiles)
                .padding(.horizontal, Spacing.page)
        case let .genre(genre):
            GenreMasonry(genre: genre)
                .padding(.horizontal, Spacing.page)
        case .none:
            EmptyView()
        }
    }
}
