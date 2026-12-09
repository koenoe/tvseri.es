import Core
import SwiftUI

/// The one map from a destination to its page. The split view's detail column
/// and the pushed stack (closed and held tall) both draw through it, so a page
/// looks the same however it was reached. Pages read the owner's
/// `ProfileSession` passed in here; the hub's toast and presentation host
/// (Remote, sheets) come from the environment (`LibraryPresenter`).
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
