import Artwork
import Core
import SwiftUI

/// Signed-in personal Home rows: **This week for you**, **Because you watched**,
/// **More {genre}**, and the signed-in **If you liked X** Toy card.
struct ThisWeekSection: View {
    let items: [HomeMe.ThisWeekItem]
    var onOpenCalendar: () -> Void = {}

    @Environment(\.pose) private var pose
    @Environment(\.kitWide) private var kitWide
    @Environment(\.dynamicTypeSize) private var typeSize
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var phoneExpanded = false

    private static let phoneShown = 3

    var body: some View {
        if !items.isEmpty {
            VStack(alignment: .leading, spacing: Spacing.headGap) {
                VStack(alignment: .leading, spacing: Spacing.s4) {
                    ViewThatFits(in: .horizontal) {
                        HStack(alignment: .center, spacing: Spacing.s16) {
                            Text(verbatim: "This week for you")
                                .kitFont(.title2)
                                .foregroundStyle(.white)
                                .lineLimit(1)
                                .fixedSize(horizontal: true, vertical: false)
                                .accessibilityAddTraits(.isHeader)
                            Spacer(minLength: Spacing.s8)
                            calendarButton
                                .fixedSize(horizontal: true, vertical: false)
                        }
                        VStack(alignment: .leading, spacing: Spacing.s8) {
                            Text(verbatim: "This week for you")
                                .kitFont(.title2)
                                .foregroundStyle(.white)
                                .accessibilityAddTraits(.isHeader)
                            calendarButton
                        }
                    }
                    HStack(spacing: Spacing.iconGap) {
                        GlyphIcon(glyph: .calendar13, textStyle: .footnote)
                            .foregroundStyle(.white.opacity(0.6))
                            .accessibilityHidden(true)
                        Text(verbatim: "From the series you follow")
                            .kitFont(.meta)
                            .foregroundStyle(.white.opacity(0.6))
                            .lineLimit(1)
                    }
                }
                .padding(.horizontal, Spacing.page)

                if pose == .closed {
                    let visible = phoneExpanded ? items : Array(items.prefix(Self.phoneShown))
                    let rest = items.count - Self.phoneShown
                    VStack(spacing: Spacing.s8) {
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
                            .padding(.top, Spacing.s4)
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
            VStack(alignment: .leading, spacing: Spacing.s4) {
                ViewThatFits(in: .horizontal) {
                    HStack(alignment: .center, spacing: Spacing.s16) {
                        Text(verbatim: "This week for you")
                            .kitFont(.title2)
                            .foregroundStyle(.white)
                            .lineLimit(1)
                            .fixedSize(horizontal: true, vertical: false)
                            .accessibilityAddTraits(.isHeader)
                        Spacer(minLength: Spacing.s8)
                        ThisWeekCalendarGhost()
                            .fixedSize(horizontal: true, vertical: false)
                    }
                    VStack(alignment: .leading, spacing: Spacing.s8) {
                        Text(verbatim: "This week for you")
                            .kitFont(.title2)
                            .foregroundStyle(.white)
                            .accessibilityAddTraits(.isHeader)
                        ThisWeekCalendarGhost()
                    }
                }
                HStack(spacing: Spacing.iconGap) {
                    GlyphIcon(glyph: .calendar13, textStyle: .footnote)
                        .foregroundStyle(.white.opacity(0.6))
                        .accessibilityHidden(true)
                    Text(verbatim: "From the series you follow")
                        .kitFont(.meta)
                        .foregroundStyle(.white.opacity(0.6))
                        .lineLimit(1)
                }
            }
            .padding(.horizontal, Spacing.page)

            Group {
                if pose == .closed {
                    let visibleCount = min(max(count, 1), Self.phoneShown)
                    VStack(spacing: Spacing.s8) {
                        ForEach(0..<visibleCount, id: \.self) { _ in
                            ScheduleTicketGhost()
                        }
                        // The "N more this week" pill's place past three
                        // (web `ThisWeekGhost`'s fold), so the tickets and
                        // what follows land where their ghosts were.
                        if count > Self.phoneShown {
                            Ghost(shape: Capsule())
                                .frame(width: 144, height: CapsuleSize.sm.height)
                                .padding(.top, Spacing.s4)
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

private struct ThisWeekCalendarGhost: View {
    var body: some View {
        Button {} label: {
            CapsuleLabel(verbatim: "Calendar", glyph: .arrowRight16, size: .sm)
                .opacity(0)
                .overlay {
                    HStack(spacing: Spacing.s8) {
                        Capsule()
                            .fill(.white.opacity(0.14))
                            .frame(maxWidth: .infinity)
                            .frame(height: 11)
                        Circle()
                            .fill(.white.opacity(0.14))
                            .frame(width: 14, height: 14)
                    }
                }
        }
        .buttonStyle(.borderedCapsule(.sm))
        .allowsHitTesting(false)
        .accessibilityHidden(true)
    }
}

struct ScheduleTicketGhost: View {
    var body: some View {
        HStack(alignment: .top, spacing: 14) {
            RoundedRectangle(cornerRadius: 6)
                .fill(.white.opacity(0.08))
                .frame(width: 56, height: 84)

            VStack(alignment: .leading, spacing: Spacing.s8) {
                Capsule()
                    .fill(.white.opacity(0.08))
                    .frame(maxWidth: 128)
                    .frame(height: 15)
                    .frame(height: 20, alignment: .center)

                HStack(spacing: Spacing.s8) {
                    RoundedRectangle(cornerRadius: 6)
                        .fill(.white.opacity(0.08))
                        .frame(width: 54, height: 22)
                    Capsule()
                        .fill(.white.opacity(0.06))
                        .frame(maxWidth: 72)
                        .frame(height: 12)
                }

                HStack(spacing: Spacing.s6) {
                    Circle()
                        .fill(.white.opacity(0.06))
                        .frame(width: 12, height: 12)
                    Capsule()
                        .fill(.white.opacity(0.06))
                        .frame(maxWidth: 78)
                        .frame(height: 12)
                }
                .frame(height: 20, alignment: .center)
            }
            .frame(maxWidth: .infinity, alignment: .leading)
        }
        .padding(.horizontal, Spacing.s16)
        .padding(.vertical, 14)
        .padding(.leading, 78)
        .frame(minHeight: 88)
        .background(alignment: .leading) {
            VStack(spacing: Spacing.s4) {
                Capsule()
                    .fill(.white.opacity(0.08))
                    .frame(width: 20, height: 18)
                Capsule()
                    .fill(.white.opacity(0.06))
                    .frame(width: 32, height: 10)
            }
            .frame(width: 78)
            .frame(maxHeight: .infinity)
            .overlay(alignment: .trailing) {
                DashedVerticalRule()
                    .stroke(.white.opacity(0.14), style: StrokeStyle(lineWidth: 2, dash: [4, 4]))
                    .frame(width: 2)
            }
        }
        .background(.white.opacity(0.05))
        .clipShape(TicketShape(stub: 78))
        .accessibilityHidden(true)
    }
}

struct BecauseYouWatchedSection: View {
    let data: HomeMe.BecauseYouWatched

    @Environment(\.pose) private var pose

    var body: some View {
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
                            color: tile.color
                        )
                        if !tile.metaItems.isEmpty {
                            MetaRow(items: tile.metaItems)
                                .frame(width: pose.posterWidth, alignment: .leading)
                        } else if !tile.line.isEmpty {
                            Text(tile.line)
                                .kitFont(.caption)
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
        let cardWidth: CGFloat = pose == .closed ? 260 : 320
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
            HStack(spacing: Spacing.s6) {
                Image(systemName: "sparkles")
                    .font(.system(size: 12, weight: .semibold))
                    .foregroundStyle(.white.opacity(0.6))
                Text(data.title)
                    .kitFont(.overline)
                    .textCase(.uppercase)
                    .foregroundStyle(.white.opacity(0.6))
            }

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
                                MetaItem(text: fact.text, glyph: HeroFact(kind: fact.kind, text: fact.text).glyph)
                            }
                            MetaRow(items: items)
                                .frame(width: posterWidth, alignment: .leading)
                        } else {
                            Text(data.source.from)
                                .kitFont(.caption)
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
                                        Image(systemName: symbol)
                                            .font(.system(size: 11, weight: .medium))
                                            .foregroundStyle(.white.opacity(0.5))
                                            .accessibilityHidden(true)
                                    }
                                    Text(pick.reason)
                                        .kitFont(.caption)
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
