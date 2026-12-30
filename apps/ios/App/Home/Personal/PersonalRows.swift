import Artwork
import Core
import SwiftUI

/// Signed-in personal Home rows: **This week for you**, **Because you watched**
/// and **More {genre}**.
struct ThisWeekSection: View {
    let items: [HomeMe.ThisWeekItem]
    let head: HomeMe.ThisWeekHead
    var onOpenCalendar: () -> Void = {}

    @Environment(\.pose) private var pose
    @State private var phoneExpanded = false

    /// Rows a phone shows before the fold pill; the ghost holds as many.
    static let phoneShown = 3

    var body: some View {
        if !items.isEmpty {
            VStack(alignment: .leading, spacing: Spacing.headGap) {
                SectionHeader(
                    verbatim: head.title,
                    subtitle: head.subtitle,
                    subtitleGlyph: .calendar13
                ) {
                    calendarButton
                }
                .padding(.horizontal, Spacing.page)

                if pose == .closed {
                    let visible = phoneExpanded ? items : Array(items.prefix(Self.phoneShown))
                    let rest = items.count - Self.phoneShown
                    // The web phone's 12 between tickets, and 12 above the pill.
                    VStack(spacing: Spacing.s12) {
                        ForEach(visible) { item in
                            ScheduleTicketView(item: item)
                        }
                        if rest > 0 {
                            FoldPill(label: "\(rest) more this week", expanded: $phoneExpanded)
                        }
                    }
                    .padding(.horizontal, Spacing.page)
                } else {
                    let pictures = RowPictures(items) { item in
                        [.init(item.poster, .poster), .init(item.provider?.logo ?? "", .icon)]
                    }
                    EdgeRow(pictures: pictures) {
                        ForEach(items) { item in
                            ScheduleTicketView(item: item)
                                .frame(width: 400)
                        }
                    }
                }
            }
        }
    }

    private var calendarButton: some View {
        HeaderLinkButton(title: "Calendar", action: onOpenCalendar)
    }
}

/// Bespoke skeleton for **This week for you** matching web `ThisWeekGhost.tsx` +
/// `TicketGhost.tsx` and `ContinueWatchingGhost`: real section header/subtitle,
/// unblinking Calendar pill ghost, neutral `ScheduleTicketGhost` rows.
struct ThisWeekGhost: View {
    let count: Int
    let head: HomeMe.ThisWeekHead

    @Environment(\.pose) private var pose

    var body: some View {
        VStack(alignment: .leading, spacing: Spacing.headGap) {
            SectionHeader(
                verbatim: head.title,
                subtitle: head.subtitle,
                subtitleGlyph: .calendar13
            ) {
                HeaderLinkGhost(title: "Calendar")
            }
            .padding(.horizontal, Spacing.page)

            Group {
                if pose == .closed {
                    let visibleCount = min(max(count, 1), ThisWeekSection.phoneShown)
                    VStack(spacing: Spacing.s12) {
                        ForEach(0..<visibleCount, id: \.self) { _ in
                            ScheduleTicketGhost()
                        }
                        // The "N more this week" pill's place past three
                        // (web `ThisWeekGhost`'s fold), so the tickets and
                        // what follows land where their ghosts were.
                        if count > ThisWeekSection.phoneShown {
                            Ghost(shape: Capsule())
                                .frame(width: 144, height: CapsuleSize.sm.height)
                        }
                    }
                    .padding(.horizontal, Spacing.page)
                } else {
                    let visibleCount = max(count, 3)
                    EdgeRow(pictures: .none) {
                        ForEach(0..<visibleCount, id: \.self) { _ in
                            ScheduleTicketGhost()
                                .frame(width: 400)
                        }
                    }
                }
            }
            .ghostPulse()
            .allowsHitTesting(false)
            .accessibilityHidden(true)
        }
    }
}


/// `ScheduleTicketView`'s box still to come (the web's `TicketGhost`): the
/// stub's count and unit, the poster, then the title, the code and label,
/// and the date, each in its own line box.
struct ScheduleTicketGhost: View {
    var body: some View {
        HStack(spacing: 0) {
            // The real stub, in its placeholder state.
            TicketStub(countdown: nil, kind: .episode)
                .redacted(reason: .placeholder)
                .frame(width: 78)

            HStack(alignment: .top, spacing: 14) {
                Ghost(shape: RoundedRectangle(cornerRadius: 6))
                    .frame(width: 56, height: 84)

                VStack(alignment: .leading, spacing: Spacing.s8) {
                    GhostLine(.bodySm, weight: .semibold, width: .points(128))
                    HStack(spacing: Spacing.s8) {
                        Ghost(shape: RoundedRectangle(cornerRadius: 6))
                            .frame(width: 54, height: 22)
                        GhostLine(.caption, weight: .medium, width: .points(72))
                    }
                    GhostLine(.meta, width: .points(84))
                }
                Spacer(minLength: 0)
            }
            .padding(.leading, Spacing.s16)
            .padding(.trailing, Spacing.s16)
            .padding(.vertical, 14)
        }
        .frame(minHeight: 88)
        .background(.white.opacity(0.05))
        .clipShape(TicketShape(stub: 78))
        .accessibilityHidden(true)
    }
}

struct BecauseYouWatchedSection: View {
    let data: HomeMe.BecauseYouWatched

    @Environment(\.pose) private var pose
    @Environment(\.kitWide) private var kitWide
    @Environment(AppModel.self) private var model: AppModel?

    var body: some View {
        let watched = model?.homeViewer.watchedIds ?? []
        VStack(alignment: .leading, spacing: Spacing.headGap) {
            SectionHeader(verbatim: data.title, subtitle: data.subtitle, style: .row)
                .padding(.horizontal, Spacing.page)

            EdgeRow(pictures: RowPictures(data.items) { [.init($0.poster, .poster)] }) {
                ForEach(data.items) { tile in
                    VStack(alignment: .leading, spacing: Spacing.s6) {
                        PosterTile(
                            id: tile.id,
                            poster: tile.poster,
                            title: tile.title,
                            source: "because-you-watched",
                            color: tile.color,
                            hasAired: tile.inferredHasAired(),
                            isWatched: watched.contains(tile.id)
                        )
                        if !tile.metaItems.isEmpty {
                            MetaRow(items: tile.metaItems)
                                .frame(width: pose.posterWidth, alignment: .leading)
                        } else if !tile.line.isEmpty {
                            // `text-caption md:text-meta` (`captionStyles.ts`).
                            Text(tile.line)
                                .kitFont(kitWide ? .meta : .caption)
                                .foregroundStyle(.white.opacity(0.6))
                                .lineLimit(1)
                                .frame(width: pose.posterWidth, alignment: .leading)
                        }
                    }
                }
            }
        }
    }
}

struct MoreGenreSection: View {
    let data: HomeMe.MoreGenre

    @Environment(\.pose) private var pose

    var body: some View {
        let cardWidth = pose.backdropWidth
        VStack(alignment: .leading, spacing: Spacing.headGap) {
            SectionHeader(
                verbatim: data.title,
                subtitle: data.subtitle,
                subtitleGlyph: .bookmark20,
                style: .row
            )
            .padding(.horizontal, Spacing.page)

            EdgeRow(pictures: RowPictures(data.items) { [.init($0.backdrop, .still), .init($0.logo, .logo)] }) {
                ForEach(data.items) { tile in
                    let route = SeriesRoute(
                        id: tile.id,
                        source: "more-genre",
                        color: tile.color,
                        hasAired: tile.inferredHasAired()
                    )
                    let lengthItems = tile.metaItems + (tile.line.isEmpty
                        ? []
                        : [MetaItem(text: tile.line, glyph: .clock13, color: .white.opacity(0.8))])
                    NavigationLink(value: route) {
                        VStack(alignment: .leading, spacing: Spacing.s8) {
                            TileArt(backdrop: tile.backdrop, logo: tile.logo, title: tile.title)
                                .aspectRatio(16 / 9, contentMode: .fit)
                                .frame(width: cardWidth)
                                .clipShape(RoundedRectangle(cornerRadius: 12))
                                .overlay {
                                    RoundedRectangle(cornerRadius: 12)
                                        .strokeBorder(.white.opacity(0.1), lineWidth: 1)
                                }
                            if !lengthItems.isEmpty {
                                MetaRow(items: lengthItems, spacing: Spacing.s12)
                                    .frame(width: cardWidth, alignment: .leading)
                            }
                        }
                    }
                    .buttonStyle(TileButton())
                    .seriesZoomSource(route)
                    .seriesContextMenu(
                        SeriesMenuTile(id: tile.id, title: tile.title, color: tile.color, hasAired: route.hasAired),
                        on: .moreGenre,
                        in: RoundedRectangle(cornerRadius: 12)
                    )
                }
            }
        }
    }
}
