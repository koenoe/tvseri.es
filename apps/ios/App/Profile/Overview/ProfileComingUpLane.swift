import Core
import SwiftUI

/// Web `ComingUp` (`coming-up/ComingUpRows.tsx` + `Ticket.tsx` + `LaterRow.tsx`):
/// perforated schedule tickets for the next 30 days followed by a `LATER`
/// hairline divider and returning/binge wait rows, capped at 4 rows total.
struct ProfileComingUpLane: View {
    let comingUp: ProfileOverview.ComingUp
    var onOpenCalendar: () -> Void = {}

    @Environment(\.kitWide) private var kitWide
    @State private var expanded = false

    var body: some View {
        let total = comingUp.tickets.count + comingUp.later.count
        let visibleLimit = expanded ? total : 4
        let visibleTickets = Array(comingUp.tickets.prefix(visibleLimit))
        let remainingAfterTickets = max(0, visibleLimit - visibleTickets.count)
        let visibleLater = Array(comingUp.later.prefix(remainingAfterTickets))

        ProfileLaneCard(
            title: "Coming up",
            dotColor: .pink,
            hollow: total == 0,
            headerTrailing: {
                if !comingUp.nothingAhead {
                    HeadLink(title: "Calendar", action: onOpenCalendar)
                }
            },
            content: {
                if total == 0 {
                    ProfileEmptyState(
                        glyph: .calendar13,
                        title: comingUp.nothingAhead ? "Nothing coming up yet" : "Nothing in the next 30 days",
                        subtitle: comingUp.nothingAhead
                            ? "When a series you follow gets a date, it counts down here."
                            : "Later dates and renewed series are on your calendar."
                    )
                } else {
                    VStack(alignment: .leading, spacing: Spacing.s12) {
                        ForEach(visibleTickets) { ticket in
                            ScheduleTicketView(item: ticket, source: "profile-coming-up", menuSurface: .comingUp)
                        }

                        if !visibleLater.isEmpty {
                            if !visibleTickets.isEmpty {
                                laterDivider
                            }
                            ForEach(visibleLater) { item in
                                laterRow(item)
                            }
                        }

                        if total > 4 {
                            FoldPill(totalCount: total, expanded: $expanded)
                        }
                    }
                }
            }
        )
    }

    private var laterDivider: some View {
        HStack(spacing: 10) {
            Text("LATER")
                .kitFont(.overline)
                .foregroundStyle(.white.opacity(0.6))
            Rectangle()
                .fill(.white.opacity(0.1))
                .frame(height: 1)
                .accessibilityHidden(true)
        }
        .frame(height: 20)
        .padding(.horizontal, Spacing.s2)
    }

    private func laterRow(_ item: ProfileOverview.ComingUpLaterItem) -> some View {
        let route = SeriesRoute(id: item.seriesId, source: "profile-coming-up-later", color: item.backdropColor)
        let accentColor: Color = item.kind == .binge ? .cyan : .pinkLight
        let trackColor: Color = item.kind == .binge ? .cyan : .pink
        let fraction = max(0.12, min(1, item.progressFraction))
        let daysText = item.daysToGo == 1 ? "1 day to go" : "\(item.daysToGo) days to go"

        return NavigationLink(value: route) {
            ProfileLaneRow {
                HStack(alignment: .center, spacing: Spacing.s16) {
                    Picture(item.poster, .poster, radius: 6, title: item.title)
                        .frame(width: 40, height: 60)
                        .posterDropShadow(cornerRadius: 6, opacity: 0.6, radius: 8, y: 4)

                    VStack(alignment: .leading, spacing: Spacing.s8) {
                        HStack(alignment: .firstTextBaseline, spacing: 10) {
                            Text(item.title)
                                .kitFont(.bodySm, weight: .semibold)
                                .foregroundStyle(.white)
                                .lineLimit(1)
                            Spacer(minLength: 0)
                            if kitWide {
                                Text(daysText)
                                    .kitFont(.caption)
                                    .monospacedDigit()
                                    .foregroundStyle(.white.opacity(0.6))
                            }
                        }

                        GeometryReader { proxy in
                            ZStack(alignment: .leading) {
                                Capsule().fill(.white.opacity(0.12))
                                Capsule()
                                    .fill(trackColor)
                                    .frame(width: proxy.size.width * fraction)
                            }
                        }
                        .frame(height: 4)

                        HStack(spacing: 10) {
                            HStack(spacing: Spacing.s4) {
                                if item.kind == .binge {
                                    GlyphIcon(glyph: .binge13, size: 12)
                                        .foregroundStyle(.ghostless(.cyan))
                                }
                                Text(item.label)
                                    .kitFont(.caption, weight: .medium)
                                    .foregroundStyle(.ghostless(accentColor))
                                    .lineLimit(1)
                            }
                            if !kitWide {
                                Text(daysText)
                                    .kitFont(.caption)
                                    .monospacedDigit()
                                    .foregroundStyle(.white.opacity(0.6))
                                    .lineLimit(1)
                            }
                        }
                    }
                    .frame(maxWidth: .infinity, alignment: .leading)
                }
            }
        }
        .buttonStyle(TileButton())
        .seriesZoomSource(route)
    }
}
