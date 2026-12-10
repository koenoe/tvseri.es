import Core
import SwiftUI

/// Calendar's side panel. Beside a page that draws the month grid (open
/// wide) it's the web's "Months with dates" (`MonthsNav`); beside the week
/// strip (held tall, closed) it's the month grid with its small header,
/// Today and ‹ ›: the grid is a picker of its own over the page (closed it's
/// modal), so it pages itself. A pick shows it on the page and closes the
/// panel where it slid in.
struct LibraryCalendarPanel: View {
    @Bindable var session: ProfileSession
    var onPicked: () -> Void

    /// The window's pose, read before the grid takes the closed one.
    @Environment(\.pose) private var pose

    var body: some View {
        if let calendar = session.calendar {
            Group {
                if LibraryCalendarForm.pageHasGrid(pose) {
                    LibraryCalendarMonthsList(session: session, calendar: calendar, onPicked: onPicked)
                } else {
                    grid(calendar)
                }
            }
            .recordsSnapshotFrame("calendar-panel")
            .accessibilityElement(children: .contain)
            .accessibilityIdentifier("calendar-months")
        }
    }

    private func grid(_ calendar: ProfileCalendar) -> some View {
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
            onOpenNoDateYet: {
                session.calendarNoDateJumps += 1
                onPicked()
            },
            monthStep: session.calendarMonthStep,
            inPanel: true
        )
        // The panel's narrow grid: the closed dots at any pose.
        .environment(\.pose, .closed)
        .environment(\.kitWide, false)
    }
}

/// The web's sidebar months (`MonthsNav`): only the months with dates, "N
/// series" beside each, the shown one marked; then No date yet, which takes
/// the page to its section.
private struct LibraryCalendarMonthsList: View {
    @Bindable var session: ProfileSession
    let calendar: ProfileCalendar
    var onPicked: () -> Void

    var body: some View {
        let shown = session.selectedCalendarMonth ?? calendar.months.first?.key
        let thisYear = calendar.today.prefix(4)
        VStack(alignment: .leading, spacing: LibraryPanelRow.spacing) {
            LibraryPanelHeading(title: "Months with dates")
            ForEach(calendar.months.filter { $0.shows > 0 }) { month in
                // "January 2027" past this year, "December" in it.
                let name = String(month.year) == thisYear ? month.label : "\(month.label) \(String(month.year))"
                LibraryPanelRow(title: name, count: month.shows, countText: "\(month.shows) series", selected: month.key == shown) {
                    session.showCalendarMonth(month.key)
                    onPicked()
                }
            }
            if calendar.noDateYet.total > 0 {
                LibraryPanelRow(title: "No date yet", count: calendar.noDateYet.total, selected: false) {
                    session.calendarNoDateJumps += 1
                    onPicked()
                }
            }
        }
    }
}
