import Core
import SwiftUI

/// The Calendar page's month controls as system toolbar items (owner on the
/// Duo, 10 Dec: actions are native toolbar buttons, as Back), in every form
/// and on a member's Calendar alike: ‹ › as one group (ACTION-AUDIT §0: a
/// date page's first trailing slot; no fixed spacer, which HIG's Duo page
/// says not to add), then Filter, which opens the months sheet as History's
/// opens its Jump to. Today is the sheet's first row, not a bar item (owner,
/// 11 Dec: held tall the identity pill and four items didn't fit). All are
/// mounted from the first frame and only switch on or off in place (as the
/// shelf's, `LibraryShelfToolbar`), so nothing pops in when the answer
/// lands; disabled, not hidden (HIG), so the bar keeps its place.
struct LibraryCalendarToolbar: Equatable {
    enum Item: Equatable {
        case previous, next, filter
    }

    struct Entry: Equatable {
        let item: Item
        let isEnabled: Bool
    }

    let previous: Entry
    let next: Entry
    /// Filter: the months sheet, live once a month has dates.
    let filter: Entry
    /// The page's actions are what it's for: kept in the bar before the
    /// system's overflow takes anything.
    let priority = ToolbarItemVisibilityPriority.high

    /// In the bar's order.
    var entries: [Entry] { [previous, next, filter] }

    /// Off while loading, failed or empty: there's no month to move.
    init(session: ProfileSession) {
        let calendar = session.calendar
        let hasMonths = calendar.map { !$0.days.isEmpty || $0.noDateYet.total > 0 } ?? false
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
