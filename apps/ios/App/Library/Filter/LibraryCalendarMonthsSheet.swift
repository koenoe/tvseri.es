import Core
import SwiftUI

/// The Calendar's Filter sheet, from the page's Filter item in every pose
/// (`LibraryFilterSheet`; owner, 10 Dec: the sidebar is the menu alone, a
/// page's options are a sheet): its months,
/// the web's "Months with dates" (`MonthsNav`), a row per month with dates
/// and its series, the shown one marked, then No date yet, which takes the
/// page to its section. A pick shows it and closes the sheet.
struct LibraryCalendarMonthsSheet: View {
    @Bindable var session: ProfileSession
    var asSheet = true
    let onClose: () -> Void

    var body: some View {
        if let calendar = session.calendar {
            let shown = session.selectedCalendarMonth ?? calendar.months.first?.key
            let thisYear = calendar.today.prefix(4)
            LibraryFilterSheet(asSheet: asSheet, onClose: onClose) {
                LibraryFilterSection(title: "Months with dates") {
                    ForEach(calendar.months.filter { $0.shows > 0 }) { month in
                        // "January 2027" past this year, "December" in it.
                        let name = String(month.year) == thisYear ? month.label : "\(month.label) \(String(month.year))"
                        LibraryFilterRow(title: name, count: month.shows, selected: month.key == shown) {
                            session.showCalendarMonth(month.key)
                            onClose()
                        }
                    }
                    if calendar.noDateYet.total > 0 {
                        LibraryFilterRow(title: "No date yet", count: calendar.noDateYet.total, selected: false) {
                            session.calendarNoDateJumps += 1
                            onClose()
                        }
                    }
                }
                .recordsSnapshotFrame("calendar-months")
                .accessibilityElement(children: .contain)
                .accessibilityIdentifier("calendar-months")
            }
        }
    }
}
