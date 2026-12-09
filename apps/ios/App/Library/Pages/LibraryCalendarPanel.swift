import Core
import SwiftUI

/// Calendar's side panel: the month grid with its small header and Today,
/// nothing else. Picking a day opens it under the page's title and closes the
/// panel where it slid in.
struct LibraryCalendarPanel: View {
    @Bindable var session: ProfileSession
    var onPicked: () -> Void

    var body: some View {
        if let calendar = session.calendar {
            ProfileCalendarMonthCard(
                calendar: calendar,
                revision: session.calendarRevision,
                activeMonth: session.selectedCalendarMonth ?? calendar.months.first?.key ?? "",
                selectedDay: session.selectedCalendarDay,
                onSelectMonth: { session.showCalendarMonth($0) },
                onJumpToday: {
                    session.showCalendarToday()
                    onPicked()
                },
                onSelectDay: { date, _ in
                    session.selectCalendarDay(date)
                    onPicked()
                },
                onOpenNextMonth: { session.showCalendarMonth($0) },
                inPanel: true
            )
            // The panel's narrow grid: the closed dots at any pose.
            .environment(\.pose, .closed)
            .environment(\.kitWide, false)
            .recordsSnapshotFrame("calendar-panel")
        }
    }
}
