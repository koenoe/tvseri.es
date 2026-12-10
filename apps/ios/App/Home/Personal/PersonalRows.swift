import Artwork
import Core
import SwiftUI

/// Signed-in personal Home rows: **This week for you**, **Because you watched**,
/// **More {genre}**, and the signed-in **If you liked X** Toy card.
struct ThisWeekSection: View {
    let items: [HomeMe.ThisWeekItem]
    var onOpenCalendar: () -> Void = {}

    @Environment(\.pose) private var pose
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var phoneExpanded = false

    private static let phoneShown = 3

    var body: some View {
        if !items.isEmpty {
            VStack(alignment: .leading, spacing: Spacing.headGap) {
                SectionHeader(
                    verbatim: "This week for you",
                    subtitle: "From the series you follow",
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
                            Button {
                                withAnimation(reduceMotion ? nil : .snappy) { phoneExpanded.toggle() }
                            } label: {
                                HStack(spacing: Spacing.s8) {
                                    Text(phoneExpanded ? "Show fewer" : "\(rest) more this week")
                                        .kitFont(.bodySm, weight: .medium)
                                    GlyphIcon(glyph: .chevronDown15)
                                        .rotationEffect(.degrees(phoneExpanded ? 180 : 0))
                                        .accessibilityHidden(true)
                                }
                                .foregroundStyle(.white.opacity(0.8))
                                .padding(.horizontal, Spacing.s16)
                                .frame(height: CapsuleSize.sm.height)
                            }
                            .buttonStyle(DashedCapsuleStyle())
                        }
                    }
                    .padding(.horizontal, Spacing.page)
                } else {
                    EdgeRow {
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
        Button(action: onOpenCalendar) {
            CapsuleLabel(verbatim: "Calendar", glyph: .arrowRight16, size: .sm)
        }
        .buttonStyle(.borderedCapsule(.sm))
    }
}

/// Bespoke skeleton for **This week for you** matching web `ThisWeekGhost.tsx` +
/// `TicketGhost.tsx` and `ContinueWatchingGhost`: real section header/subtitle,
/// unblinking Calendar pill ghost, neutral `ScheduleTicketGhost` rows.
struct ThisWeekGhost: View {
    let count: Int

    @Environment(\.pose) private var pose

    private static let phoneShown = 3

    var body: some View {
        VStack(alignment: .leading, spacing: Spacing.headGap) {
            SectionHeader(
                verbatim: "This week for you",
                subtitle: "From the series you follow",
                subtitleGlyph: .calendar13
            ) {
                ThisWeekCalendarGhost()
            }
            .padding(.horizontal, Spacing.page)

            Group {
                if pose == .closed {
                    let visibleCount = min(max(count, 1), Self.phoneShown)
                    VStack(spacing: Spacing.s12) {
                        ForEach(0..<visibleCount, id: \.self) { _ in
                            ScheduleTicketGhost()
                        }
                        // The "N more this week" pill's place past three
                        // (web `ThisWeekGhost`'s fold), so the tickets and
                        // what follows land where their ghosts were.
                        if count > Self.phoneShown {
                            Ghost(shape: Capsule())
                                .frame(width: 144, height: CapsuleSize.sm.height)
                        }
                    }
                    .padding(.horizontal, Spacing.page)
                } else {
                    let visibleCount = max(count, 3)
                    EdgeRow {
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

/// The header's Calendar capsule still to come, a flat ghost in its box.
private struct ThisWeekCalendarGhost: View {
    var body: some View {
        Button {} label: {
            CapsuleLabel(verbatim: "Calendar", glyph: .arrowRight16, size: .sm)
        }
        .buttonStyle(.borderedCapsule(.sm))
        .ghostFace(Capsule())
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

            EdgeRow {
                ForEach(data.items) { tile in
                    VStack(alignment: .leading, spacing: Spacing.s6) {
                        PosterTile(
                            id: tile.id,
                            poster: tile.poster,
                            title: tile.title,
                            source: "because-you-watched",
                            color: tile.color,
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

            EdgeRow {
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
                            TileArt(backdrop: tile.backdrop, logo: tile.logo, title: tile.title, style: .ticket)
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
                    .seriesContextMenu(for: route.id, in: RoundedRectangle(cornerRadius: 12))
                }
            }
        }
    }
}

struct IfYouLikedCard: View {
    let data: HomeMe.IfYouLiked

    @Environment(AppModel.self) private var model
    @Environment(\.pose) private var pose
    @Environment(\.kitWide) private var kitWide
    @Environment(\.dynamicTypeSize) private var typeSize

    var body: some View {
        let posterWidth: CGFloat = kitWide ? 150 : 140
        let sourceWatched = data.source.fromKind == .watched
            || (model.phase == .signedIn && model.homeViewer.watchedIds.contains(data.source.id))

        VStack(alignment: .leading, spacing: Spacing.s12) {
            ToyLabel(systemName: "sparkles", title: data.title)

            if !data.subline.isEmpty {
                Text(data.subline)
                    .kitFont(.title3)
                    .foregroundStyle(.white)
            }

            ScrollView(.horizontal) {
                HStack(alignment: .top, spacing: Spacing.s16) {
                    // Source poster (`LikedSource.tsx`)
                    VStack(alignment: .leading, spacing: Spacing.s8) {
                        let sourceRoute = SeriesRoute(id: data.source.id, source: "if-you-liked-source")
                        NavigationLink(value: sourceRoute) {
                            Picture(data.source.poster, .poster, radius: 10, title: data.source.title)
                                .frame(width: posterWidth)
                                .overlay(alignment: .topLeading) {
                                    if sourceWatched {
                                        WatchedBadge()
                                            .padding(Spacing.s8)
                                    }
                                }
                        }
                        .buttonStyle(TileButton())
                        .seriesZoomSource(sourceRoute)
                        .seriesContextMenu(for: sourceRoute.id, in: RoundedRectangle(cornerRadius: 10))
                        .accessibilityLabel(Text(verbatim: data.source.title))

                        if !data.source.meta.isEmpty {
                            let items = data.source.meta.map { fact in
                                MetaItem(text: fact.text, glyph: fact.icon.glyph)
                            }
                            MetaRow(items: items)
                                .frame(width: posterWidth, alignment: .leading)
                        } else {
                            // `text-caption md:text-meta` (`LikedSource`).
                            Text(data.source.from)
                                .kitFont(kitWide ? .meta : .caption)
                                .foregroundStyle(.white.opacity(0.6))
                                .lineLimit(1)
                                .frame(width: posterWidth, alignment: .leading)
                        }
                    }

                    Image(systemName: "arrow.right")
                        .font(.system(size: 16, weight: .semibold))
                        .foregroundStyle(.white.opacity(0.35))
                        .frame(height: posterWidth * 1.5)
                        .accessibilityHidden(true)

                    // Picks (`LikedPick.tsx`: poster + wrapping reason, no redundant extra title)
                    ForEach(data.items) { pick in
                        let pickRoute = SeriesRoute(id: pick.id, source: "if-you-liked")
                        VStack(alignment: .leading, spacing: Spacing.s8) {
                            NavigationLink(value: pickRoute) {
                                Picture(pick.poster, .poster, radius: 10, title: pick.title)
                                    .frame(width: posterWidth)
                            }
                            .buttonStyle(TileButton())
                            .seriesZoomSource(pickRoute)
                            .seriesContextMenu(for: pick.id, in: RoundedRectangle(cornerRadius: 10))
                            .accessibilityLabel(Text(verbatim: pick.title))

                            if !pick.reason.isEmpty {
                                HStack(alignment: .firstTextBaseline, spacing: Spacing.s4) {
                                    if let symbol = reasonSymbol(for: pick.reasonKind) {
                                        // The web's 13 pt glyph, the line's /60.
                                        GlyphIcon(systemName: symbol, size: 13, textStyle: .footnote)
                                            .foregroundStyle(.white.opacity(0.6))
                                            .accessibilityHidden(true)
                                    }
                                    // `text-caption md:text-meta` (`LikedPick`).
                                    Text(pick.reason)
                                        .kitFont(kitWide ? .meta : .caption)
                                        .foregroundStyle(.white.opacity(0.6))
                                        .lineLimit(typeSize.isAccessibilitySize ? nil : 2)
                                        .fixedSize(horizontal: false, vertical: true)
                                }
                                .frame(width: posterWidth, alignment: .leading)
                            }
                        }
                    }
                }
            }
            .contentMargins(.horizontal, kitWide ? Spacing.s24 : Spacing.s16)
            .padding(.horizontal, -(kitWide ? Spacing.s24 : Spacing.s16))
            .scrollIndicators(.hidden)
        }
        .padding(kitWide ? Spacing.s24 : Spacing.s16)
        .background(.black.opacity(0.25), in: RoundedRectangle(cornerRadius: 16))
        .padding(.horizontal, Spacing.page)
    }

    private func reasonSymbol(for kind: HomeMe.IfYouLiked.Pick.ReasonKind?) -> String? {
        switch kind {
        case .genre: "tag"
        case .network: "tv"
        case .theme: "sparkles"
        case .unknown, nil: nil
        }
    }
}
