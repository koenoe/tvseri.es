import Core
import SwiftUI

/// How the Calendar page draws for the room it gets (owner and the panel
/// audit, 10 Dec): the month grid is on screen once, in the page wherever
/// the page has room for it, otherwise in the slide-in panel.
nonisolated enum LibraryCalendarForm: Equatable, Sendable {
    /// The web's desktop calendar (from 768 pt, the web's `md`: open wide
    /// with the sidebar put away): title and the calendar's count, the month
    /// with its summary, six weeks of poster cells and the legend; a day
    /// opens as the popover on its cell.
    case month
    /// Open wide beside the sidebar (its months list, or the menu after
    /// "Library"): the month in the closed display's cells with its summary,
    /// and the picked day under it.
    case compact
    /// Closed and held tall: title and the month's summary, the picked day's
    /// week strip under the month's name (which opens the grid panel) and
    /// the day.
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
/// slide-in, which only the strip needs. Today ‹ › are the page's toolbar
/// items in every form (`LibraryCalendarToolbar`), never in the month's card.
/// Long-press on a ticket: the ticket menu, each write with its Undo.
struct LibraryCalendarPage: View {
    let session: ProfileSession
    /// The empty Calendar's way to the library.
    var onOpenLibrary: (() -> Void)?

    @Environment(\.pose) private var pose
    @Environment(\.librarySidebarHostsPanel) private var sidebarHostsPanel
    /// The strip's month name opens the sidebar's panel through it; absent
    /// where the page is drawn outside the Library's split view.
    @Environment(LibraryNavigation.self) private var navigation: LibraryNavigation?
    @Environment(\.legibilityWeight) private var legibility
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
        let bar = LibraryCalendarToolbar(session: session, form: form)
        return LibraryPageHost(session: session, section: .calendar) {
            LibraryCalendarBody(
                session: session,
                form: form,
                onOpenMonths: openMonths,
                onOpenLibrary: onOpenLibrary
            )
        }
        // The strip's month name is the grid's one trigger: no bar button.
        .librarySidePanel("Months", glyph: .calendarDays18, isOpen: $panelOpen, toolbarButton: false) {
            LibraryCalendarPanel(session: session) { panelOpen = false }
        }
        // A page with its own grid needs no slide-in grid: the slide-in
        // reads this as "hosted elsewhere" and draws nothing.
        .environment(\.librarySidebarHostsPanel, sidebarHostsPanel || form != .strip)
        // Today ‹ › are the bar's, in every form and pose (owner, 10 Dec:
        // actions are native toolbar buttons): the Duo takes them into its
        // vertical bar under Back.
        .toolbar { LibraryCalendarToolbarContent(bar: bar, session: session, bold: legibility == .bold) }
        .libraryNavigationTitle("Calendar")
    }

    /// The strip's month name: the grid panel wherever it is. Held tall
    /// the split view's sidebar slides it over the page, even after
    /// "Library" put the menu there; closed the page's own slides in.
    private func openMonths() {
        guard let navigation, navigation.layout != .collapsed else {
            panelOpen = true
            return
        }
        Self.showGridPanel(in: navigation)
    }

    /// The sidebar's grid back in place of the menu (after "Library"), slid
    /// over the page held tall.
    static func showGridPanel(in navigation: LibraryNavigation) {
        navigation.select(.calendar)
        navigation.columnVisibility = .all
    }
}
