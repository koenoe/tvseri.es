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
                            thisWeekTicket(item)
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
                            thisWeekTicket(item)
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

    private func thisWeekTicket(_ item: HomeMe.ThisWeekItem) -> some View {
        let route = SeriesRoute(
            id: item.seriesId,
            source: "this-week",
            color: item.color,
            season: item.season,
            hasAired: item.inferredHasAired()
        )
        let days = RelativeDate.daysTo(airDate: item.airDate, now: .now)
        let isPast = (days ?? 0) < 0
        let countdown = days.flatMap { $0 >= 0 ? RelativeDate.countdownOf(daysToGo: $0) : nil }
        let stubKind: TicketStub.Kind = switch item.kind {
        case .finale: .finale
        case .premiere: .premiere
        case .episode, .unknown: .episode
        }
        let labelColor: Color = stubKind == .finale ? .cyan : .pinkLight
        let dateText = WatchDateCalendar.formatAirWeekdayDate(item.airDate) ?? item.facts.first ?? item.airDate
        let nextAired = days.map { $0 <= 0 } ?? false
        let spokenLabel = thisWeekAccessibilityLabel(
            item: item,
            countdown: countdown,
            isPast: isPast,
            dateText: dateText
        )

        return NavigationLink(value: route) {
            ZStack(alignment: .topTrailing) {
                HStack(spacing: 0) {
                    TicketStub(countdown: countdown, kind: stubKind, isThisWeek: true, isPast: isPast)
                        .frame(width: 78)

                    HStack(alignment: .top, spacing: 14) {
                        Picture(item.poster, .poster, radius: 6, title: item.title)
                            .frame(width: 56, height: 84)

                        VStack(alignment: .leading, spacing: Spacing.s8) {
                            Text(item.title)
                                .kitFont(.bodySm, weight: .semibold)
                                .foregroundStyle(.white)
                                .lineLimit(1)
                                .padding(.trailing, (pose != .closed && item.provider != nil) ? Spacing.s24 : 0)

                            if item.code != nil || !item.label.isEmpty || (item.note?.isEmpty == false) {
                                if typeSize.isAccessibilitySize {
                                    FlowLayout(spacing: Spacing.s8, lineSpacing: Spacing.s4) {
                                        thisWeekMiddleRowContent(item: item, labelColor: labelColor, includeNote: true, singleLine: false)
                                    }
                                } else {
                                    ViewThatFits(in: .horizontal) {
                                        thisWeekMiddleRow(item: item, labelColor: labelColor, includeNote: true)
                                        thisWeekMiddleRow(item: item, labelColor: labelColor, includeNote: false)
                                    }
                                }
                            }

                            HStack(spacing: Spacing.s8) {
                                MetaItem(text: dateText, glyph: .calendar13)
                                Spacer(minLength: Spacing.s4)
                                if item.waiting {
                                    HStack(spacing: Spacing.s4) {
                                        GlyphIcon(glyph: .binge13, size: 12)
                                            .foregroundStyle(.white.opacity(0.6))
                                        if pose != .closed {
                                            Text("Waiting to binge")
                                                .kitFont(.caption)
                                                .foregroundStyle(.white.opacity(0.6))
                                                .lineLimit(1)
                                        }
                                    }
                                } else if item.onWatchlist {
                                    HStack(spacing: Spacing.s4) {
                                        GlyphIcon(glyph: .bookmark20, size: 12)
                                            .foregroundStyle(.white.opacity(0.6))
                                        if pose != .closed {
                                            Text("Watchlist")
                                                .kitFont(.caption)
                                                .foregroundStyle(.white.opacity(0.6))
                                                .lineLimit(1)
                                        }
                                    }
                                }
                            }
                        }
                        Spacer(minLength: 0)
                    }
                    .padding(.horizontal, Spacing.s16)
                    .padding(.vertical, 14)
                }

                if pose != .closed, let provider = item.provider, !provider.logo.isEmpty {
                    LogoMark(url: provider.logo, slot: .icon) {
                        Color.white.opacity(0.1)
                    }
                    .frame(width: 20, height: 20)
                    .clipShape(RoundedRectangle(cornerRadius: 6))
                    .padding(.top, Spacing.s12)
                    .padding(.trailing, Spacing.s16)
                    .accessibilityLabel(provider.name)
                }
            }
            .frame(minHeight: 88)
            .background(.white.opacity(0.05))
            .clipShape(TicketShape(stub: 78))
        }
        .buttonStyle(TileButton())
        .seriesZoomSource(route)
        .accessibilityLabel(spokenLabel)
        .seriesContextMenu(
            for: route.id,
            context: .thisWeek(nextAired: nextAired),
            in: TicketShape(stub: 78)
        )
    }

    private func thisWeekMiddleRow(item: HomeMe.ThisWeekItem, labelColor: Color, includeNote: Bool) -> some View {
        HStack(spacing: Spacing.s8) {
            thisWeekMiddleRowContent(item: item, labelColor: labelColor, includeNote: includeNote, singleLine: true)
        }
    }

    @ViewBuilder
    private func thisWeekMiddleRowContent(
        item: HomeMe.ThisWeekItem,
        labelColor: Color,
        includeNote: Bool,
        singleLine: Bool
    ) -> some View {
        if let code = item.code, !code.isEmpty {
            Text(code)
                .kitFont(.caption, weight: .semibold)
                .monospacedDigit()
                .foregroundStyle(.white.opacity(0.9))
                .padding(.horizontal, Spacing.s6)
                .frame(minHeight: 20)
                .background(.white.opacity(0.1), in: RoundedRectangle(cornerRadius: 6))
                .fixedSize(horizontal: true, vertical: false)
        }
        if !item.label.isEmpty {
            Text(item.label)
                .kitFont(.caption, weight: .medium)
                .foregroundStyle(labelColor)
                .lineLimit(singleLine ? 1 : nil)
                .fixedSize(horizontal: singleLine, vertical: !singleLine)
        }
        if includeNote, let note = item.note, !note.isEmpty {
            Text(note)
                .kitFont(.caption)
                .foregroundStyle(.white.opacity(0.6))
                .lineLimit(singleLine ? 1 : nil)
                .fixedSize(horizontal: singleLine, vertical: !singleLine)
        }
    }

    private func thisWeekAccessibilityLabel(
        item: HomeMe.ThisWeekItem,
        countdown: RelativeDate.Countdown?,
        isPast: Bool,
        dateText: String
    ) -> String {
        let stubText: String? = if isPast {
            "Aired"
        } else if let countdown {
            switch countdown.unit {
            case .today: "Today"
            case .day: countdown.count == 1 ? "1 day" : "\(countdown.count) days"
            case .week: countdown.count == 1 ? "1 week" : "\(countdown.count) weeks"
            case .month: countdown.count == 1 ? "1 month" : "\(countdown.count) months"
            }
        } else {
            nil
        }
        let statusText: String? = if item.waiting {
            "Waiting to binge"
        } else if item.onWatchlist {
            "Watchlist"
        } else {
            nil
        }
        return [
            item.title,
            stubText,
            item.code,
            item.label.isEmpty ? nil : item.label,
            item.note,
            dateText,
            statusText,
        ]
        .compactMap { $0 }
        .filter { !$0.isEmpty }
        .joined(separator: ", ")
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
