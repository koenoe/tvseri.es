import Core
import SwiftUI

/// One Premieres ticket (Home · every other section, 4; the web's
/// `PremiereTicket`): the 78 pt stub, then the backdrop with its title art,
/// then the words: the premiere in meta semibold pink, the day and the
/// release in a meta line, Watchlist beside them (closed under them, as the
/// web's phone ticket, whose 250 pt body has no room beside). The whole
/// ticket opens the series.
struct PremiereTicket: View {
    let tile: Home.Tile

    @Environment(\.pose) private var pose

    var body: some View {
        let route = SeriesRoute(id: tile.id, source: Self.source, color: tile.color)
        NavigationLink(value: route) {
            VStack(alignment: .leading, spacing: 0) {
                TileArt(backdrop: tile.backdrop, logo: tile.logo, title: tile.title, style: .ticket)
                    .aspectRatio(16 / 9, contentMode: .fit)
                words
            }
            .padding(.leading, Self.stub)
            .frame(minHeight: 84)
            // The stub runs the ticket's whole height, beside the body.
            .background(alignment: .leading) {
                TicketStub(countdown: tile.countdown(now: .now))
                    .frame(width: Self.stub)
            }
            .background(.white.opacity(0.05))
            .clipShape(TicketShape(stub: Self.stub))
            .contentShape(TicketShape(stub: Self.stub))
        }
        .buttonStyle(TileButton())
        .seriesZoomSource(route)
        .seriesContextMenu(in: TicketShape(stub: Self.stub))
        .accessibilityLabel(accessibilityLabel)
        // Over its room, above the ticket's link: it doesn't open the series.
        .watchlistOverRoom(title: tile.title)
    }

    static let source = "premieres"
    private static let stub: CGFloat = 78

    /// The board's `padding: 12 16` row: the lines, then Watchlist's place.
    /// Closed the web's phone body: 12 all round, the pill on its own line.
    @ViewBuilder private var words: some View {
        if pose == .closed {
            VStack(alignment: .leading, spacing: Spacing.s12) {
                lines
                WatchlistCapsule.Room()
            }
            .padding(Spacing.s12)
        } else {
            HStack(spacing: Spacing.s8) {
                lines
                    .frame(maxWidth: .infinity, alignment: .leading)
                WatchlistCapsule.Room()
            }
            .padding(.vertical, Spacing.s12)
            .padding(.horizontal, Spacing.s16)
        }
    }

    private var lines: some View {
        VStack(alignment: .leading, spacing: 0) {
            if !tile.label.isEmpty {
                Text(verbatim: tile.label)
                    .kitFont(.meta, weight: .semibold)
                    .foregroundStyle(Color.pinkLight)
                    .lineLimit(1)
            }
            MetaRow(items: facts)
        }
    }

    /// The day, then the release ("Full season"), as the web's ticket.
    private var facts: [MetaItem] {
        let glyphs: [Glyph] = [.calendar13, .season13]
        return zip(tile.facts.prefix(2), glyphs).map { MetaItem(text: $0, glyph: $1) }
    }

    /// `ticketLabel`: the series, then what and when.
    private var accessibilityLabel: String {
        ([tile.title, tile.label] + tile.facts).filter { !$0.isEmpty }.joined(separator: ", ")
    }
}
