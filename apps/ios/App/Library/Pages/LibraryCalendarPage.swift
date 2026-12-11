import Core
import SwiftUI

/// How the Calendar page draws for the room it gets (owner, 10 Dec): the
/// whole month in the page in every pose; its months are the Filter sheet.
nonisolated enum LibraryCalendarForm: Equatable, Sendable {
    /// The web's desktop calendar (from 768 pt, the web's `md`: open wide
    /// with the sidebar put away): title and the calendar's count, the month
    /// with its summary, six weeks of poster cells and the legend; a day
    /// opens as the popover on its cell.
    case month
    /// Below 768 (closed, held tall, open wide beside the sidebar): the
    /// month in the closed display's cells with its summary (not closed),
    /// and the picked day under it.
    case compact

    /// The web's `md` (768): from it the month grid takes desktop cells.
    static let monthWidth: CGFloat = 768

    static func form(width: CGFloat) -> Self {
        width >= monthWidth ? .month : .compact
    }
}

/// The Library's Calendar in the form its width gives it
/// (`LibraryCalendarForm`). ‹ › and Filter (the months sheet, Today its first row) are the
/// page's toolbar items in every form and pose (`LibraryCalendarToolbar`),
/// never in the month's card.
/// Long-press on a ticket: the ticket menu, each write with its Undo.
struct LibraryCalendarPage: View {
    let session: ProfileSession
    /// The empty Calendar's way to the library.
    var onOpenLibrary: (() -> Void)?

    @Environment(ProfilePresenter.self) private var presenter
    @Environment(\.legibilityWeight) private var legibility
    @Environment(\.pose) private var pose
    @Environment(\.librarySidebarBeside) private var sidebarBeside

    var body: some View {
        // Measured where it's laid out, so the first frame has its form.
        GeometryReader { proxy in
            page(LibraryCalendarForm.form(width: proxy.size.width))
        }
    }

    private func page(_ form: LibraryCalendarForm) -> some View {
        let bar = LibraryCalendarToolbar(session: session)
        return LibraryPageHost(session: session, section: .calendar) {
            LibraryCalendarBody(
                session: session,
                form: form,
                onOpenLibrary: onOpenLibrary
            )
        }
        // The bar's, in every form and pose (owner, 10 Dec: actions are
        // native toolbar buttons): the Duo takes them into its vertical bar.
        .tabToolbar {
            LibraryCalendarToolbarContent(bar: bar, session: session, bold: legibility == .bold) {
                presenter.open(.calendarMonths)
            }
        }
        .libraryNavigationTitle("Calendar")
        // The sidebar's coming and going swaps the form a pass after it
        // raises the title level with the bar: both at once, as on a fold.
        // Animated, the tiles flew from one column into three over the
        // fading month and the title slid over the month's head (owner's
        // recording, 11 Dec).
        .transaction(value: form) { $0.animation = nil }
        .transaction(value: sidebarBeside) { $0.animation = nil }
    }
}
