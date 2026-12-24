import Core
import SwiftUI

/// The one map from a destination to its page, in every pose, yours or a
/// member's. Pages read
/// the Library's `ProfileSession` passed in here and three things from the
/// environment:
/// - `ProfilePresenter`: the toast and every overlay (`openRemote`,
///   `openHistory`, `open(.filter(.history))`, `openCalendarDay` …), one host
///   per Library, yours and each member's;
/// - `libraryIsOwner`: whose Library it is;
/// - `LibraryNavigation`: `select(_:)` and `open(_:lens:in:)` to go to another
///   page or shelf.
///
/// Until the member is known the session is unnamed (`isUnnamed`): its loads
/// return at once, so a page draws its placeholder answer, never a failure.
/// A page's controls are its own system toolbar items; Filter opens the shared
/// `LibraryFilterSheet` with the page's own sections, hosted by
/// `ProfilePresenter` as an overlay.
struct LibraryDestinationView: View {
    let destination: LibraryDestination
    let session: ProfileSession

    var body: some View {
        switch destination {
        case .overview:
            LibraryOverviewPage(session: session)
        case .watching, .upToDate, .watchlist, .finished, .favourites, .stopped, .all:
            LibraryListPage(destination: destination, session: session)
        case .calendar:
            LibraryCalendarPage(session: session)
        case .history:
            LibraryHistoryPage(session: session)
        case .circle:
            LibraryCirclePage(session: session)
        case .year:
            LibraryYearPage(session: session)
        }
    }
}
