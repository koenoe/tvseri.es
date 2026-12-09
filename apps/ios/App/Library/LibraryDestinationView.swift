import Core
import SwiftUI

/// The one map from a destination to its page. The split view's detail column
/// draws through it in every pose (collapsed, it's the pushed page), so a page
/// looks the same however it was reached. Pages read the owner's
/// `ProfileSession` passed in here and two things from the environment:
/// - `ProfilePresenter`: the toast and every overlay (`openRemote`,
///   `openHistory`, `open(.historyCameFrom)`, `openCalendarDay` …), one host
///   for the whole Library, as the member profile shell has its own;
/// - `LibraryNavigation`: `select(_:)` to go to another destination (Calendar's
///   "History" link, say) and `push(_:)` for a route over the page.
///
/// Until the member is known the session is unnamed (`isUnnamed`): its loads
/// return at once, so a page draws its placeholder answer, never a failure.
/// A page's controls go in one system `ToolbarItemGroup` on the page (Filter,
/// and Select where it has one); Filter opens the shared `LibraryFilterSheet`
/// with the page's own sections, hosted by `ProfilePresenter` as an overlay.
struct LibraryDestinationView: View {
    let destination: LibraryDestination
    let session: ProfileSession

    var body: some View {
        switch destination {
        case .upNext:
            LibraryUpNextPage(session: session)
        case .watching, .watchlist, .finished, .favourites, .stopped:
            LibraryListPage(destination: destination, session: session)
        case .calendar:
            LibraryCalendarPage(session: session)
        case .history:
            LibraryHistoryPage(session: session)
        case .circle:
            LibraryCirclePage(session: session)
        case .year:
            LibraryYearPage(session: session)
        case .profile:
            LibraryProfilePage(session: session)
        case let .member(username):
            LibraryMemberPage(username: username)
        }
    }
}
