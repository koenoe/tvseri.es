import Core
import SwiftUI

/// The Calendar page's month controls as system toolbar items (owner on the
/// Duo, 10 Dec: actions are native toolbar buttons, as Back), in every form
/// and on a member's Calendar alike: Today ‹ › as one group (ACTION-AUDIT §0:
/// a date page's first trailing slot; no fixed spacer, which HIG's Duo page
/// says not to add), then Filter, which opens the months sheet as History's
/// opens its Jump to. All are mounted from the first frame and only switch on
/// or off in place (as the shelf's, `LibraryShelfToolbar`), so nothing pops
/// in when the answer lands. Today is disabled, not hidden, where it would
/// change nothing, which closed is never: there it also scrolls (HIG: dim an unavailable item rather than remove it, so
/// the bar keeps its place).
struct LibraryCalendarToolbar: Equatable {
    enum Item: Equatable {
        case today, previous, next, filter
    }

    struct Entry: Equatable {
        let item: Item
        let isEnabled: Bool
    }

    let today: Entry
    let previous: Entry
    let next: Entry
    /// Filter: the months sheet, live once a month has dates.
    let filter: Entry
    /// The page's actions are what it's for: kept in the bar before the
    /// system's overflow takes anything.
    let priority = ToolbarItemVisibilityPriority.high

    /// In the bar's order.
    var entries: [Entry] { [today, previous, next, filter] }

    /// Off while loading, failed or empty: there's no month to move.
    /// `revealsDay`: closed, Today also brings the day's list back into view
    /// (`calendarDayReveals`), so it stays on once today is picked.
    init(session: ProfileSession, form: LibraryCalendarForm, revealsDay: Bool = false) {
        let calendar = session.calendar
        let hasMonths = calendar.map { !$0.days.isEmpty || $0.noDateYet.total > 0 } ?? false
        // The desktop month opens a day only as its popover: Today there is
        // today's month alone.
        let todayMoves = session.canShowCalendarToday(pickedDayShows: form != .month)
        today = Entry(item: .today, isEnabled: hasMonths && (todayMoves || revealsDay))
        previous = Entry(item: .previous, isEnabled: hasMonths && session.canStepCalendarMonth(by: -1))
        next = Entry(item: .next, isEnabled: hasMonths && session.canStepCalendarMonth(by: 1))
        filter = Entry(item: .filter, isEnabled: hasMonths)
    }
}

/// `LibraryCalendarToolbar` in the bar. The page builds `bar` in its own
/// body, so a view's observation of the session redraws the items.
struct LibraryCalendarToolbarContent: ToolbarContent {
    let bar: LibraryCalendarToolbar
    let session: ProfileSession
    let bold: Bool
    let onOpenMonths: () -> Void

    var body: some ToolbarContent {
        ToolbarItemGroup(placement: .topBarTrailing) {
            Button(action: session.showCalendarToday) {
                Label("Today", glyph: .calendar22, bold: bold)
            }
            .disabled(!bar.today.isEnabled)

            Button { session.stepCalendarMonth(by: -1) } label: {
                Label("Previous month", glyph: .chevronLeft16, bold: bold)
            }
            .disabled(!bar.previous.isEnabled)

            Button { session.stepCalendarMonth(by: 1) } label: {
                Label("Next month", glyph: .chevronRight16, bold: bold)
            }
            .disabled(!bar.next.isEnabled)
        }
        .visibilityPriority(bar.priority)

        LibraryFilterToolbarItem(isEnabled: bar.filter.isEnabled, action: onOpenMonths)
    }
}
