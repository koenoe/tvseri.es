import Core
import SwiftUI

/// How the Calendar page draws for the room it gets (owner and the panel
/// audit, 10 Dec): the month grid is on screen once, in the page wherever
/// the page has room for it, otherwise in the slide-in panel.
nonisolated enum LibraryCalendarForm: Equatable, Sendable {
    /// The web's desktop calendar (from 768 pt, the web's `md`: open wide
    /// with the sidebar put away): title and the calendar's count, the month
    /// with its summary, Today and ‹ ›, six weeks of poster cells and the
    /// legend; a day opens as the popover on its cell.
    case month
    /// Open wide beside the sidebar (its months list, or the menu after
    /// "Library"): the month in the closed display's cells with its summary,
    /// Today and ‹ ›, and the picked day under it.
    case compact
    /// Closed and held tall: title and the month's summary, the picked day's
    /// week strip (its month's name opens the grid panel) and the day, ‹ ›
    /// and Today in the bar.
    case strip

    /// The web's `md` (768): from it the month grid takes desktop cells.
    static let monthWidth: CGFloat = 768

    static func form(width: CGFloat, pose: Pose) -> Self {
        if width >= monthWidth { return .month }
        return pageHasGrid(pose) ? .compact : .strip
    }

    /// Whether the page draws the month grid itself (open wide, whatever the
    /// sidebar holds); otherwise the slide-in panel holds the grid. The
    /// panel reads it too: the months list beside a grid, the grid beside a
    /// strip.
    static func pageHasGrid(_ pose: Pose) -> Bool { pose == .wide }
}

/// The Library's Calendar in the form its width gives it
/// (`LibraryCalendarForm`). Where its panel goes is the Library's one rule
/// (`librarySidebarHostsPanel`): the sidebar's, or else the page's own
/// slide-in, which only the strip needs.
/// Long-press on a ticket: the ticket menu, each write with its Undo.
struct LibraryCalendarPage: View {
    let session: ProfileSession
    /// The empty Calendar's way to the library.
    var onOpenLibrary: (() -> Void)?

    @Environment(\.legibilityWeight) private var legibility
    @Environment(\.pose) private var pose
    @Environment(\.librarySidebarHostsPanel) private var sidebarHostsPanel
    /// The strip's month name opens the sidebar's panel through it; absent
    /// where the page is drawn outside the Library's split view.
    @Environment(LibraryNavigation.self) private var navigation: LibraryNavigation?
    @State private var panelOpen: Bool

    /// `panelOpen`: the page shows with its month panel out (a snapshot).
    init(session: ProfileSession, onOpenLibrary: (() -> Void)? = nil, panelOpen: Bool = false) {
        self.session = session
        self.onOpenLibrary = onOpenLibrary
        self._panelOpen = State(initialValue: panelOpen)
    }

    var body: some View {
        // Measured where it's laid out, so the first frame has its form.
        GeometryReader { proxy in
            page(LibraryCalendarForm.form(width: proxy.size.width, pose: pose))
        }
    }

    private func page(_ form: LibraryCalendarForm) -> some View {
        LibraryPageHost(session: session, section: .calendar) {
            LibraryCalendarBody(
                session: session,
                form: form,
                // Beside the sidebar's panel the sidebar names the page.
                showsTitle: !(form == .compact && sidebarHostsPanel),
                onOpenMonths: openMonths,
                onOpenLibrary: onOpenLibrary
            )
        }
        .librarySidePanel("Months", isOpen: $panelOpen) {
            LibraryCalendarPanel(session: session) { panelOpen = false }
        }
        // A page with its own grid needs no slide-in grid: the slide-in
        // reads this as "hosted elsewhere" and draws nothing.
        .environment(\.librarySidebarHostsPanel, sidebarHostsPanel || form != .strip)
        .libraryNavigationTitle("Calendar")
        .toolbar {
            // The month and compact forms carry Today ‹ › in their month's
            // header: one place to change the month.
            if form == .strip {
                monthButtons
            }
        }
        .sensoryFeedback(.selection, trigger: session.selectedCalendarMonth)
    }

    @ToolbarContentBuilder private var monthButtons: some ToolbarContent {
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

    /// The strip's month name: the grid panel wherever it is. The page's own
    /// slides in, or the sidebar's slides over the page held tall.
    private func openMonths() {
        guard sidebarHostsPanel, let navigation else {
            panelOpen = true
            return
        }
        navigation.select(.calendar)
        navigation.columnVisibility = .all
    }
}
