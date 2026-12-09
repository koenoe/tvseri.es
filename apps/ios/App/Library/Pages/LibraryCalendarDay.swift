import Core
import SwiftUI

/// The picked day under the Calendar's grid: its tickets and the steps to
/// the dated days either side (the day card's own content, in the page), or
/// a line saying nothing airs and a step to the next dated day.
struct LibraryCalendarDay: View {
    @Bindable var session: ProfileSession
    let calendar: ProfileCalendar

    var body: some View {
        if let selected = session.selectedCalendarDay {
            if calendar.days.contains(where: { $0.date == selected }) {
                // Stepping a day can cross into the next month: the month follows.
                let date = Binding(
                    get: { session.selectedCalendarDay ?? selected },
                    set: { session.selectCalendarDay($0) }
                )
                ProfileCalendarDayContent(
                    calendar: calendar,
                    selectedDate: date,
                    onNavigate: {},
                    onDismiss: {}
                )
                .recordsSnapshotFrame("calendar-day")
            } else {
                nothingAirs(selected)
            }
        }
    }

    private func nothingAirs(_ selected: String) -> some View {
        let isToday = selected == calendar.today
        let next = calendar.days.first { $0.date > selected }
        let heading = ProfileCalendarDayContent.longHeading(selected)

        return VStack(alignment: .leading, spacing: Spacing.s12) {
            VStack(alignment: .leading, spacing: Spacing.s2) {
                Text(isToday ? "Today, \(heading)" : heading)
                    .kitFont(.title3, weight: .semibold)
                    .foregroundStyle(.white)
                    .lineLimit(1)
                    .accessibilityAddTraits(.isHeader)
                Text(isToday ? "Nothing airs today" : "Nothing airs this day")
                    .kitFont(.meta)
                    .foregroundStyle(.white.opacity(0.6))
            }
            .padding(.horizontal, Spacing.s4)

            if let next {
                Button {
                    session.selectCalendarDay(next.date)
                } label: {
                    HStack(spacing: Spacing.s6) {
                        Text("Next: \(WatchDateCalendar.formatAirWeekdayDate(next.date) ?? next.date)")
                        GlyphIcon(glyph: .chevronRight16, size: 13)
                            .accessibilityHidden(true)
                    }
                }
                .buttonStyle(.borderedCapsule(.sm, leadingIcon: false))
            }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
    }
}
