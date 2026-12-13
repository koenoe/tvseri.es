import Artwork
import Core
import SwiftUI

/// Perforated TV schedule ticket (`TicketShape` + `TicketStub` + poster + metadata):
/// shared by Home's "This week for you" and Profile Overview's "Coming up" tickets.
struct ScheduleTicketView: View {
    let seriesID: Int
    let title: String
    let poster: String
    let color: String
    let season: Int
    let episode: Int?
    let airDate: String
    /// The answer's count (a calendar day's); nil with `countsFromToday`.
    let daysToGo: Int?
    /// A This week ticket counts from the app's UTC day (`\.today`), so a
    /// page left open past midnight moves on.
    private var countsFromToday = false
    let code: String?
    let label: String
    let note: String?
    let isPremiere: Bool
    let isFinale: Bool
    let waiting: Bool
    let onWatchlist: Bool
    let provider: ProfileProviderIcon?
    let dateTextOverride: String?
    let compactLayout: Bool
    let source: String
    /// Where its long press happens: This week, Coming up or the Calendar.
    let menuSurface: SeriesMenu.Surface
    var onBeforeNavigate: (() -> Void)? = nil

    init(item: HomeMe.ThisWeekItem, source: String = "this-week", menuSurface: SeriesMenu.Surface = .thisWeek) {
        self.seriesID = item.seriesId
        self.title = item.title
        self.poster = item.poster
        self.color = item.color
        self.season = item.season
        self.episode = nil
        self.airDate = item.airDate
        self.daysToGo = nil
        self.countsFromToday = true
        self.code = item.code
        self.label = item.label
        self.note = item.note
        self.isPremiere = item.kind == .premiere
        self.isFinale = item.kind == .finale
        self.waiting = item.waiting
        self.onWatchlist = item.onWatchlist
        self.provider = item.provider.map { ProfileProviderIcon(logo: $0.logo, name: $0.name) }
        self.dateTextOverride = item.facts.first
        self.compactLayout = false
        self.source = source
        self.menuSurface = menuSurface
        self.onBeforeNavigate = nil
    }

    init(
        day: ProfileCalendar.Day,
        ticket: ProfileCalendar.Ticket,
        show: ProfileCalendar.Show?,
        source: String = "profile-calendar",
        onBeforeNavigate: (() -> Void)? = nil
    ) {
        self.seriesID = ticket.seriesId
        self.title = show?.title ?? ""
        self.poster = show?.poster ?? ""
        self.color = show?.backdropColor ?? ""
        self.season = ticket.season
        self.episode = ticket.episode
        self.airDate = day.date
        self.daysToGo = day.daysToGo
        self.code = ticket.code
        self.label = ticket.label
        self.note = ticket.note
        self.isPremiere = ticket.kind == .premiere
        self.isFinale = ticket.kind == .finale
        self.waiting = ticket.held
        self.onWatchlist = ticket.onWatchlist
        self.provider = show?.provider
        self.dateTextOverride = ticket.dateText
        self.compactLayout = true
        self.source = source
        self.menuSurface = .calendar
        self.onBeforeNavigate = onBeforeNavigate
    }

    @Environment(\.pose) private var pose
    /// The stack's one push, on every stack (`landingNavigation`): a
    /// calendar day's popover, card or sheet is drawn outside the stack,
    /// where a `NavigationLink` has nothing to push on (owner, 10 Dec: its
    /// tickets did nothing).
    @Environment(DiscoverNavigator.self) private var navigator: DiscoverNavigator?
    @Environment(\.dynamicTypeSize) private var typeSize
    @Environment(\.today) private var today

    var body: some View {
        let daysToGo = countsFromToday ? RelativeDate.daysTo(airDate: airDate, now: today) : daysToGo
        let isPast = (daysToGo ?? 0) < 0
        let countdown = daysToGo.flatMap { $0 >= 0 ? RelativeDate.countdownOf(daysToGo: $0) : nil }
        let stubKind: TicketStub.Kind = if isFinale {
            .finale
        } else if isPremiere {
            .premiere
        } else {
            .episode
        }
        let labelColor: Color = stubKind == .finale ? .cyan : .pinkLight
        let dateText = dateTextOverride?.isEmpty == false
            ? (dateTextOverride ?? airDate)
            : (WatchDateCalendar.formatAirWeekdayDate(airDate) ?? airDate)
        let nextAired = daysToGo.map { $0 <= 0 } ?? false
        let route = SeriesRoute(
            id: seriesID,
            source: source,
            color: color,
            season: season,
            episode: episode,
            hasAired: nextAired
        )
        let spokenLabel = accessibilityLabelText(countdown: countdown, isPast: isPast, dateText: dateText)
        let showProvider = pose != .closed && !compactLayout && provider != nil && !(provider?.logo.isEmpty ?? true)
        let posterWidth: CGFloat = compactLayout ? 48 : 56
        let posterHeight: CGFloat = compactLayout ? 72 : 84

        let ticket = ZStack(alignment: .topTrailing) {
            HStack(spacing: 0) {
                TicketStub(countdown: countdown, kind: stubKind, isThisWeek: true, isPast: isPast)
                    .frame(width: 78)

                HStack(alignment: .top, spacing: compactLayout ? Spacing.s12 : 14) {
                    Picture(poster, .poster, radius: 6, title: title)
                        .frame(width: posterWidth, height: posterHeight)

                    VStack(alignment: .leading, spacing: compactLayout ? Spacing.s6 : Spacing.s8) {
                        Text(title)
                            .kitFont(.bodySm, weight: .semibold)
                            .foregroundStyle(.white)
                            .lineLimit(1)
                            .padding(.trailing, showProvider ? Spacing.s24 : 0)

                        if code != nil || !label.isEmpty || (note?.isEmpty == false) {
                            if typeSize.isAccessibilitySize {
                                FlowLayout(spacing: Spacing.s8, lineSpacing: Spacing.s4) {
                                    middleRowContent(labelColor: labelColor, includeNote: true, singleLine: false)
                                }
                            } else {
                                ViewThatFits(in: .horizontal) {
                                    middleRow(labelColor: labelColor, includeNote: true)
                                    middleRow(labelColor: labelColor, includeNote: false)
                                    // A narrow lane (Coming up in the fold's 358 pane, closed):
                                    // the code alone, or with no code the label, cut to the
                                    // lane, so the ticket never runs past it.
                                    middleRow(labelColor: labelColor, includeNote: false, includeLabel: code?.isEmpty ?? true, wholeLabel: false)
                                }
                            }
                        }

                        // The date whole with its badge, then without the
                        // badge; only a lane narrower still truncates it
                        // (10 Dec: the closed display's 282 pt Coming up
                        // card ran 10 pt over).
                        ViewThatFits(in: .horizontal) {
                            dateRow(dateText, wholeDate: true, badge: true)
                            dateRow(dateText, wholeDate: true, badge: false)
                            dateRow(dateText, wholeDate: false, badge: false)
                        }
                    }
                    Spacer(minLength: 0)
                }
                .padding(.leading, compactLayout ? 14 : Spacing.s16)
                .padding(.trailing, Spacing.s16)
                .padding(.vertical, compactLayout ? Spacing.s12 : 14)
            }

            if showProvider, let provider {
                LogoMark(url: provider.logo, slot: .icon) {
                    Color.white.opacity(0.1)
                }
                .frame(width: 20, height: 20)
                .clipShape(RoundedRectangle(cornerRadius: compactLayout ? 5 : 6))
                .padding(.top, Spacing.s12)
                .padding(.trailing, Spacing.s16)
                .accessibilityLabel(provider.name)
            }
        }
        .frame(minHeight: compactLayout ? 84 : 88)
        .background(.white.opacity(0.05))
        .clipShape(TicketShape(stub: 78))

        Group {
            if let navigator {
                Button {
                    onBeforeNavigate?()
                    navigator.open(route)
                } label: {
                    ticket
                }
            } else {
                NavigationLink(value: route) { ticket }
                    .simultaneousGesture(TapGesture().onEnded {
                        onBeforeNavigate?()
                    })
            }
        }
        .buttonStyle(TileButton())
        .seriesZoomSource(route)
        .accessibilityLabel(spokenLabel)
        .accessibilityIdentifier("schedule-ticket")
        .seriesContextMenu(
            SeriesMenuTile(id: seriesID, title: title, poster: poster, color: color, hasAired: nextAired),
            on: menuSurface,
            in: TicketShape(stub: 78)
        )
    }

    private func dateRow(_ dateText: String, wholeDate: Bool, badge: Bool) -> some View {
        HStack(spacing: Spacing.s8) {
            MetaItem(text: dateText, glyph: .calendar13)
                .fixedSize(horizontal: wholeDate, vertical: false)
            if badge {
                Spacer(minLength: Spacing.s4)
                if waiting {
                    HStack(spacing: Spacing.s4) {
                        GlyphIcon(glyph: .binge13, size: 12)
                            .foregroundStyle(.white.opacity(0.6))
                        if pose != .closed && !compactLayout {
                            // `MetaItem`: meta (`Ticket`).
                            Text("Waiting to binge")
                                .kitFont(.meta)
                                .foregroundStyle(.white.opacity(0.6))
                                .lineLimit(1)
                        }
                    }
                } else if onWatchlist {
                    HStack(spacing: Spacing.s4) {
                        GlyphIcon(glyph: .bookmark13, size: 12)
                            .foregroundStyle(.white.opacity(0.6))
                        if pose != .closed && !compactLayout {
                            Text("Watchlist")
                                .kitFont(.meta)
                                .foregroundStyle(.white.opacity(0.6))
                                .lineLimit(1)
                        }
                    }
                }
            }
        }
    }

    private func middleRow(labelColor: Color, includeNote: Bool, includeLabel: Bool = true, wholeLabel: Bool = true) -> some View {
        HStack(spacing: Spacing.s8) {
            middleRowContent(labelColor: labelColor, includeNote: includeNote, includeLabel: includeLabel, wholeLabel: wholeLabel, singleLine: true)
        }
    }

    @ViewBuilder
    private func middleRowContent(
        labelColor: Color,
        includeNote: Bool,
        includeLabel: Bool = true,
        wholeLabel: Bool = true,
        singleLine: Bool
    ) -> some View {
        if let code, !code.isEmpty {
            BadgePill(text: code, variant: .code(minWidth: compactLayout ? 50 : 54, height: compactLayout ? 20 : 22))
        }
        if includeLabel, !label.isEmpty {
            Text(label)
                .kitFont(.caption, weight: .medium)
                .foregroundStyle(.ghostless(labelColor))
                .lineLimit(singleLine ? 1 : nil)
                .fixedSize(horizontal: singleLine && wholeLabel, vertical: !singleLine)
        }
        if includeNote, let note, !note.isEmpty {
            Text(note)
                .kitFont(.caption)
                .foregroundStyle(.white.opacity(0.6))
                .lineLimit(singleLine ? 1 : nil)
                .fixedSize(horizontal: singleLine, vertical: !singleLine)
        }
    }

    private func accessibilityLabelText(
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
        let statusText: String? = if waiting {
            "Waiting to binge"
        } else if onWatchlist {
            "Watchlist"
        } else {
            nil
        }
        return [
            title,
            stubText,
            code,
            label.isEmpty ? nil : label,
            note,
            dateText,
            statusText,
        ]
        .compactMap { $0 }
        .filter { !$0.isEmpty }
        .joined(separator: ", ")
    }
}
