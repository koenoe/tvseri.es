import Core
import SwiftUI

/// One of the hub's sections (the web's `HubSection`): its head, then its
/// shape, 16 under the head closed and held tall and 24 open wide. A
/// failed section keeps its loading ghost's room under the failed card,
/// as the web's `SectionError` over its placeholder.
struct HubSectionView: View {
    let section: Discover.Section
    let retry: () async -> Void

    @Environment(\.pose) private var pose

    var body: some View {
        VStack(alignment: .leading, spacing: pose == .wide ? Spacing.s24 : Spacing.s16) {
            head
                .recordsSnapshotFrame("lead-\(section.kind.rawValue)-head")
                .padding(.horizontal, Spacing.page)
            if section.failed {
                HubSectionBody(kind: section.kind, shape: Discover.placeholderBody(section.kind), retry: retry)
                    .hidden()
                    .overlay { SectionFailedSlot(title: section.title, fills: true, retry: retry) }
                    .accessibilityElement(children: .contain)
            } else {
                HubSectionBody(kind: section.kind, shape: section.body, retry: retry)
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
                IconLine(.ruler13) {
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

/// A section's shape by its kind, on the page margin (DESIGN.md, Spacing:
/// 32 in every pose): a row runs edge to edge and sets its own margin as its
/// scroll content's (`EdgeRow`), every other shape sits inside the margin,
/// here and nowhere else.
struct HubSectionBody: View {
    let kind: Discover.Section.Kind
    let shape: Discover.Section.Body
    let retry: () async -> Void

    var body: some View {
        if shape.isRow {
            content
        } else {
            content
                .recordsSnapshotFrame("lead-body-\(kind.rawValue)")
                .padding(.horizontal, Spacing.page)
        }
    }

    @ViewBuilder private var content: some View {
        switch shape {
        case let .duration(cells):
            DurationRow(cells: cells)
        case let .favourites(shows):
            // The web's `Row look="hubRanked"`: each place an outlined
            // numeral behind its poster.
            PosterRow(items: shows.enumerated().map { index, show in
                PosterRow.Item(id: show.id, poster: show.poster, title: show.title, rank: index + 1)
            }, source: "discover-favourites")
        case let .goDeeper(cards):
            GoDeeperRow(cards: cards)
        case let .decade(decade):
            DecadeGrid(decade: decade)
        case let .where(halves):
            WherePair(halves: halves)
        case let .network(network):
            NetworkSection(network: network, retry: retry)
        case let .theme(tiles):
            ThemeGrid(tiles: tiles)
        case let .genre(genre):
            GenreMasonry(genre: genre)
        case .none:
            EmptyView()
        }
    }
}

private extension Discover.Section.Body {
    /// A row that scrolls edge to edge (Decade's open wide too: its axis
    /// and grid take the margin themselves, as the row's content does).
    var isRow: Bool {
        switch self {
        case .duration, .favourites, .goDeeper, .decade: true
        case .where, .network, .theme, .genre, .none: false
        }
    }
}
