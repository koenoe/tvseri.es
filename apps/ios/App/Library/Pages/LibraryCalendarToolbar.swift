import Core
import SwiftUI

/// The Calendar page's month controls as system toolbar items (owner on the
/// Duo, 10 Dec: actions are native toolbar buttons, as Back), in every form
/// and on a member's Calendar alike: Today on its own, then ‹ › as one group,
/// which iOS draws as one glass capsule and the Duo moves into its vertical
/// bar under Back. All are mounted from the first frame and only switch on
/// or off in place (as the shelf's, `LibraryShelfToolbar`), so nothing pops
/// in when the answer lands. Today is disabled, not hidden, where it would
/// change nothing (HIG: dim an unavailable item rather than remove it, so
/// the bar keeps its place).
struct LibraryCalendarToolbar: Equatable {
    enum Item: Equatable {
        case today, previous, next
    }

    struct Entry: Equatable {
        let item: Item
        let isEnabled: Bool
    }

    let today: Entry
    let previous: Entry
    let next: Entry
    /// The page's actions are what it's for: kept in the bar before the
    /// system's overflow takes anything.
    let priority = ToolbarItemVisibilityPriority.high

    /// In the bar's order.
    var entries: [Entry] { [today, previous, next] }

    /// Off while loading, failed or empty: there's no month to move.
    init(session: ProfileSession, form: LibraryCalendarForm) {
        let calendar = session.calendar
        let hasMonths = calendar.map { !$0.days.isEmpty || $0.noDateYet.total > 0 } ?? false
        // The desktop month opens a day only as its popover: Today there is
        // today's month alone.
        let todayMoves = session.canShowCalendarToday(pickedDayShows: form != .month)
        today = Entry(item: .today, isEnabled: hasMonths && todayMoves)
        previous = Entry(item: .previous, isEnabled: hasMonths && session.canStepCalendarMonth(by: -1))
        next = Entry(item: .next, isEnabled: hasMonths && session.canStepCalendarMonth(by: 1))
    }
}

/// `LibraryCalendarToolbar` in the bar. The page builds `bar` in its own
/// body, so a view's observation of the session redraws the items.
struct LibraryCalendarToolbarContent: ToolbarContent {
    let bar: LibraryCalendarToolbar
    let session: ProfileSession
    let bold: Bool

    var body: some ToolbarContent {
        ToolbarItem(placement: .topBarTrailing) {
            Button(action: session.showCalendarToday) {
                Label("Today", glyph: .calendar22, bold: bold)
            }
            .disabled(!bar.today.isEnabled)
        }
        .visibilityPriority(bar.priority)

        // Today is its own capsule, ‹ › share the next.
        ToolbarSpacer(.fixed, placement: .topBarTrailing)

        ToolbarItemGroup(placement: .topBarTrailing) {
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
    }
}
