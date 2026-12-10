import Core
import SwiftUI

/// The Library's Calendar: the picked day's week strip and tickets under the
/// title, ‹ › and Today in the toolbar, and the month grid in a side panel
/// sliding in from the leading edge (the strip's month title opens it too).
/// Long-press on a ticket: the ticket menu, each write with its Undo.
struct LibraryCalendarPage: View {
    let session: ProfileSession
    /// The empty Calendar's way to the library.
    var onOpenLibrary: (() -> Void)?

    @Environment(\.legibilityWeight) private var legibility
    @State private var panelOpen: Bool

    /// `panelOpen`: the page shows with its month panel out (a snapshot).
    init(session: ProfileSession, onOpenLibrary: (() -> Void)? = nil, panelOpen: Bool = false) {
        self.session = session
        self.onOpenLibrary = onOpenLibrary
        self._panelOpen = State(initialValue: panelOpen)
    }

    var body: some View {
        LibraryPageHost(session: session, section: .calendar) {
            LibraryCalendarBody(
                session: session,
                onOpenMonths: { panelOpen = true },
                onOpenLibrary: onOpenLibrary
            )
        }
        .librarySidePanel("Months", glyph: .calendarDays18, isOpen: $panelOpen) {
            LibraryCalendarPanel(session: session) { panelOpen = false }
        }
        .libraryNavigationTitle("Calendar")
        .toolbar {
            ToolbarItemGroup(placement: .primaryAction) {
                Button {
                    session.stepCalendarMonth(by: -1)
                } label: {
                    Label("Previous month", glyph: .chevronLeft16, bold: legibility == .bold)
                }
                .disabled(!session.canStepCalendarMonth(by: -1))

                Button {
                    session.stepCalendarMonth(by: 1)
                } label: {
                    Label("Next month", glyph: .chevronRight16, bold: legibility == .bold)
                }
                .disabled(!session.canStepCalendarMonth(by: 1))

                Button {
                    session.showCalendarToday()
                } label: {
                    Label("Today", glyph: .calendar22, bold: legibility == .bold)
                }
                .disabled(session.calendar == nil)
            }
        }
        .sensoryFeedback(.selection, trigger: session.selectedCalendarMonth)
    }
}
