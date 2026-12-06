import Core
import SwiftUI

extension PosterRow {
    /// Home's poster rows: Top Picks, Hidden gems.
    init(items: [Home.Tile], source: String) {
        self.init(items: items.map { Item(id: $0.id, poster: $0.poster, title: $0.title) }, source: source)
    }
}

/// New this week: wide tiles, the backdrop with its title art, then the
/// pink premiere words and the title.
struct BackdropRow: View {
    let items: [Home.Tile]
    let source: String

    @Environment(\.pose) private var pose

    var body: some View {
        ScrollView(.horizontal) {
            LazyHStack(alignment: .top, spacing: pose.gutter) {
                ForEach(items) { tile in
                    BackdropTile(tile: tile, source: source)
                        .frame(width: pose == .closed ? 280 : 360)
                }
            }
            .scrollTargetLayout()
        }
        .scrollIndicators(.hidden)
        .scrollClipDisabled()
        .scrollTargetBehavior(.viewAligned)
    }
}

private struct BackdropTile: View {
    let tile: Home.Tile
    let source: String

    var body: some View {
        let route = SeriesRoute(id: tile.id, source: source, color: tile.color)
        NavigationLink(value: route) {
            VStack(alignment: .leading, spacing: Spacing.s8) {
                Picture(tile.backdrop, .tile)
                    .overlay(alignment: .bottomLeading) {
                        if !tile.logo.isEmpty {
                            Picture(tile.logo, .logo)
                                .frame(width: 140, height: 44)
                                .padding(Spacing.s12)
                        }
                    }
                VStack(alignment: .leading, spacing: 2) {
                    if !tile.label.isEmpty {
                        Text(tile.label)
                            .kitFont(.meta, weight: .semibold)
                            .foregroundStyle(Color.pinkLight)
                    }
                    Text(tile.title)
                        .kitFont(.tileTitle)
                        .foregroundStyle(.white)
                        .lineLimit(1)
                }
            }
        }
        .buttonStyle(TileButton())
        .seriesZoomSource(route)
        .seriesContextMenu(in: .rect(cornerRadius: 12))
        .accessibilityElement(children: .combine)
    }
}

/// Premieres: the web's tickets, a pink stub counting down ("Tonight",
/// "5 Weeks") and the series' words. They stack closed and sit two to a row
/// open (open wide one a pane).
struct PremiereTickets: View {
    let items: [Home.Tile]

    @Environment(\.pose) private var pose

    var body: some View {
        let columns = Array(repeating: GridItem(.flexible(), spacing: pose == .wide ? Spacing.foldGap : pose.gutter, alignment: .top), count: pose == .closed ? 1 : 2)
        LazyVGrid(columns: columns, alignment: .leading, spacing: pose.gutter) {
            ForEach(items) { tile in
                PremiereTicket(tile: tile)
            }
        }
    }
}

private struct PremiereTicket: View {
    let tile: Home.Tile

    var body: some View {
        let route = SeriesRoute(id: tile.id, source: "premieres", color: tile.color)
        NavigationLink(value: route) {
            HStack(spacing: 0) {
                stub
                    .frame(width: 78)
                    .frame(maxHeight: .infinity)
                    .background(Color.pink.opacity(0.07))
                VStack(alignment: .leading, spacing: 2) {
                    Text(tile.title)
                        .kitFont(.tileTitle)
                        .foregroundStyle(.white)
                        .lineLimit(1)
                    if !tile.label.isEmpty {
                        Text(tile.label)
                            .kitFont(.meta, weight: .semibold)
                            .foregroundStyle(Color.pinkLight)
                            .lineLimit(1)
                    }
                    Text(tile.facts.joined(separator: " · "))
                        .kitFont(.meta)
                        .foregroundStyle(.white.opacity(0.6))
                        .lineLimit(1)
                }
                .padding(Spacing.s16)
                Spacer(minLength: 0)
            }
            .frame(minHeight: 84)
            .background(.white.opacity(0.05))
            .clipShape(.rect(cornerRadius: 12))
        }
        .buttonStyle(TileButton())
        .seriesZoomSource(route)
        .seriesContextMenu(in: .rect(cornerRadius: 12))
        .accessibilityElement(children: .combine)
    }

    @ViewBuilder private var stub: some View {
        if let countdown = tile.countdown(now: .now) {
            VStack(spacing: 0) {
                if countdown.unit == .today {
                    Circle().fill(Color.pink).frame(width: 8, height: 8)
                    Text(.countdownTonight)
                        .kitFont(.caption, weight: .semibold)
                        .foregroundStyle(Color.pinkLight)
                } else {
                    Text(verbatim: "\(countdown.count)")
                        .kitFont(.title2)
                        .foregroundStyle(Color.pink)
                    Text(unit(countdown))
                        .kitFont(.caption)
                        .foregroundStyle(Color.pinkLight)
                }
            }
        }
    }

    private func unit(_ countdown: RelativeDate.Countdown) -> LocalizedStringResource {
        switch countdown.unit {
        case .day where countdown.count == 1: .countdownDay
        case .today, .day: .countdownDays
        case .week: .countdownWeeks
        case .month: .countdownMonths
        }
    }
}
