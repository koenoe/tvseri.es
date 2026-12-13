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
    /// The app's day (`DayClock`), so the words move on at UTC midnight.
    @Environment(\.today) private var today

    var body: some View {
        let route = SeriesRoute(id: tile.id, source: Self.source, color: tile.color, hasAired: tile.inferredHasAired())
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
                TicketStub(countdown: tile.countdown(now: today))
                    .frame(width: Self.stub)
            }
            .background(.white.opacity(0.05))
            .clipShape(TicketShape(stub: Self.stub))
            .contentShape(TicketShape(stub: Self.stub))
        }
        .buttonStyle(TileButton())
        .seriesZoomSource(route)
        .seriesContextMenu(
            SeriesMenuTile(id: tile.id, title: tile.title, color: tile.color, hasAired: route.hasAired),
            on: .premiereTicket,
            in: TicketShape(stub: Self.stub)
        )
        .accessibilityLabel(accessibilityLabel)
        // Over its room, above the ticket's link: it doesn't open the series.
        .watchlistOverRoom(seriesID: tile.id, title: tile.title, alignment: pose == .closed ? .leading : .trailing)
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
        VStack(alignment: .leading, spacing: Spacing.s4) {
            if !tile.label.isEmpty {
                Text(verbatim: tile.label)
                    .kitFont(.caption, weight: .medium)
                    .foregroundStyle(.ghostless(.pinkLight))
                    .lineLimit(1)
            }
            MetaRow(items: facts)
        }
    }

    /// The day, then the release ("Full season"), as the web's ticket.
    private var facts: [MetaItem] {
        tile.metaItems
    }

    /// `ticketLabel`: the series, spoken countdown, then what and when.
    private var accessibilityLabel: String {
        let countdownWord: String? = switch tile.countdown(now: today)?.unit {
        case nil: nil
        case .today: "Tonight"
        case .day: tile.countdown(now: today).map { $0.count == 1 ? "1 day" : "\($0.count) days" }
        case .week: tile.countdown(now: today).map { $0.count == 1 ? "1 week" : "\($0.count) weeks" }
        case .month: tile.countdown(now: today).map { $0.count == 1 ? "1 month" : "\($0.count) months" }
        }
        return ([tile.title, countdownWord, tile.label] + tile.facts)
            .compactMap { $0 }
            .filter { !$0.isEmpty }
            .joined(separator: ", ")
    }
}
