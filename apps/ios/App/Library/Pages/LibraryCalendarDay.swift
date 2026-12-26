import Core
import SwiftUI

/// The picked day under the Calendar's grid: its tickets (the day card's own
/// content, in the page), or a line saying nothing airs. No pager of its
/// own: the month above picks days and the bar pages months.
struct LibraryCalendarDay: View {
    let session: ProfileSession
    let calendar: ProfileCalendar

    @Environment(AppModel.self) private var model
    /// The day Tell me was pressed on: it alone says it will
    @State private var asked: String?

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
                    showsSteps: false,
                    ask: ask(on: selected),
                    onAsk: {
                        asked = selected
                        Task { await model.askForNotifications() }
                    },
                    onNavigate: {}
                )
                .recordsSnapshotFrame("calendar-day")
            } else {
                nothingAirs(selected)
            }
        }
    }

    /// On your own calendar, for a day still to come.
    private func ask(on day: String) -> PushAsk {
        guard calendar.isOwner, day > calendar.today else { return .gone }
        return PushAsk(model.pushPermission, asked: asked == day)
    }

    /// What VoiceOver hears when the closed page brings the day into view:
    /// its heading and summary, as the list shows them.
    static func announcement(for selected: String, in calendar: ProfileCalendar) -> String {
        let heading = RelativeDate.longDay(selected)
        if let day = calendar.days.first(where: { $0.date == selected }) {
            return "\(heading), \(day.summary)"
        }
        let isToday = selected == calendar.today
        return isToday ? "Today, \(heading), Nothing airs today" : "\(heading), Nothing airs this day"
    }

    private func nothingAirs(_ selected: String) -> some View {
        let isToday = selected == calendar.today
        let heading = RelativeDate.longDay(selected)

        return VStack(alignment: .leading, spacing: Spacing.s12) {
            VStack(alignment: .leading, spacing: Spacing.s2) {
                Text(isToday ? "Today, \(heading)" : heading)
                    .kitFont(.title3, weight: .semibold)
                    .foregroundStyle(.white)
                    .lineLimit(1)
                    .accessibilityAddTraits(.isHeader)
                    .accessibilityIdentifier("calendar-day-heading")
                Text(isToday ? "Nothing airs today" : "Nothing airs this day")
                    .kitFont(.meta)
                    .foregroundStyle(.white.opacity(0.6))
            }
            .padding(.horizontal, Spacing.s4)
        }
        .frame(maxWidth: .infinity, alignment: .leading)
    }
}
