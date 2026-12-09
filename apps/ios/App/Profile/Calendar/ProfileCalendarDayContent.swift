import Core
import SwiftUI

/// Shared Calendar Day body used inside Closed `ClosedBottomCard`, Held Tall
/// `.sheet`, and Open Wide `ProfileCalendarDayPopoverOverlay`: date heading,
/// summary, `ScheduleTicketView` list, and `DaySteps` (`‹ prev` / `next ›`) footer.
struct ProfileCalendarDayContent: View {
    let calendar: ProfileCalendar
    @Binding var selectedDate: String
    var showHeader = true
    var asSheet = false
    var onNavigate: () -> Void
    var onDismiss: () -> Void

    @Environment(\.closedCardDrag) private var closedCardDrag

    private var activeDay: ProfileCalendar.Day? {
        calendar.days.first { $0.date == selectedDate } ?? calendar.days.first
    }

    private var activeIndex: Int? {
        guard let activeDay else { return nil }
        return calendar.days.firstIndex { $0.date == activeDay.date }
    }

    var body: some View {
        if let day = activeDay {
            let showsByID = Dictionary(
                calendar.shows.map { ($0.seriesId, $0) },
                uniquingKeysWith: { first, _ in first }
            )

            VStack(alignment: .leading, spacing: Spacing.s12) {
                if showHeader {
                    VStack(alignment: .leading, spacing: Spacing.s2) {
                        Text(Self.longHeading(day.date))
                            .kitFont(.title3, weight: .semibold)
                            .foregroundStyle(.white)
                            .lineLimit(1)

                        Text(day.summary)
                            .kitFont(.meta)
                            .foregroundStyle(.white.opacity(0.6))
                            .monospacedDigit()
                            .lineLimit(1)
                    }
                    .padding(.horizontal, Spacing.s4)
                    .padding(.top, Spacing.s2)
                }

                if asSheet {
                    ScrollView {
                        VStack(spacing: Spacing.s12) {
                            ForEach(day.tickets) { ticket in
                                ScheduleTicketView(
                                    day: day,
                                    ticket: ticket,
                                    show: showsByID[ticket.seriesId],
                                    onBeforeNavigate: onNavigate
                                )
                            }
                        }
                        .padding(.vertical, 2)
                    }
                    .scrollIndicators(.hidden)
                    .scrollBounceBehavior(.basedOnSize)
                    .onScrollGeometryChange(for: Bool.self) { geometry in
                        geometry.contentOffset.y + geometry.contentInsets.top > 12
                    } action: { _, scrolled in
                        if scrolled {
                            closedCardDrag?.onExpand?()
                        }
                    }
                } else {
                    VStack(spacing: Spacing.s12) {
                        ForEach(day.tickets) { ticket in
                            ScheduleTicketView(
                                day: day,
                                ticket: ticket,
                                show: showsByID[ticket.seriesId],
                                onBeforeNavigate: onNavigate
                            )
                        }
                    }
                }

                dayStepsFooter
            }
        } else {
            EmptyView()
        }
    }

    @ViewBuilder
    private var dayStepsFooter: some View {
        let days = calendar.days
        let prevDay: ProfileCalendar.Day? = activeIndex.flatMap { $0 > 0 ? days[$0 - 1] : nil }
        let nextDay: ProfileCalendar.Day? = activeIndex.flatMap { $0 + 1 < days.count ? days[$0 + 1] : nil }

        if prevDay != nil || nextDay != nil {
            HStack(spacing: Spacing.s8) {
                if let prevDay {
                    Button {
                        selectedDate = prevDay.date
                    } label: {
                        HStack(spacing: Spacing.s6) {
                            GlyphIcon(glyph: .chevronLeft16, size: 12)
                                .accessibilityHidden(true)
                            Text(WatchDateCalendar.formatAirWeekdayDate(prevDay.date) ?? prevDay.date)
                                .kitFont(.bodySm, weight: .medium)
                                .monospacedDigit()
                                .lineLimit(1)
                        }
                        .foregroundStyle(.white.opacity(0.8))
                        .padding(.horizontal, 10)
                        .frame(minHeight: 44)
                        .contentShape(.rect)
                    }
                    .buttonStyle(.plain)
                } else {
                    Spacer(minLength: 0)
                }

                Spacer(minLength: 0)

                if let nextDay {
                    Button {
                        selectedDate = nextDay.date
                    } label: {
                        HStack(spacing: Spacing.s6) {
                            Text(WatchDateCalendar.formatAirWeekdayDate(nextDay.date) ?? nextDay.date)
                                .kitFont(.bodySm, weight: .medium)
                                .monospacedDigit()
                                .lineLimit(1)
                            GlyphIcon(glyph: .chevronRight13, size: 12)
                                .accessibilityHidden(true)
                        }
                        .foregroundStyle(.white.opacity(0.8))
                        .padding(.horizontal, 10)
                        .frame(minHeight: 44)
                        .contentShape(.rect)
                    }
                    .buttonStyle(.plain)
                }
            }
            .padding(.bottom, asSheet ? Spacing.s4 : 0)
        }
    }

    static func longHeading(_ isoDate: String) -> String {
        let parts = isoDate.split(separator: "-").compactMap { Int($0) }
        guard parts.count == 3 else { return isoDate }
        let cal = WatchDateCalendar.mondayCalendar()
        guard let date = cal.date(from: DateComponents(year: parts[0], month: parts[1], day: parts[2])) else {
            return isoDate
        }
        return date.formatted(.dateTime.weekday(.wide).month(.wide).day())
    }
}
