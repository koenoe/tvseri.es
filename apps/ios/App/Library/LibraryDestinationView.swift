import Core
import SwiftUI

/// The one map from a destination to its page. The split view's detail column
/// draws through it in every pose (collapsed, it's the pushed page), so a page
/// looks the same however it was reached, yours or a member's. Pages read
/// the Library's `ProfileSession` passed in here and three things from the
/// environment:
/// - `ProfilePresenter`: the toast and every overlay (`openRemote`,
///   `openHistory`, `open(.historyFilter)`, `openCalendarDay` …), one host
///   per Library, yours and each member's;
/// - `libraryIsOwner`: whose Library it is;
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

    @Environment(LibraryNavigation.self) private var navigation
    @Environment(\.libraryIsOwner) private var isOwner

    var body: some View {
        switch destination {
        case .overview:
            LibraryOverviewPage(
                session: session,
                onSelectSection: { navigation.select($0) },
                onOpenLibrary: { shelf, lens in
                    Self.openShelf(shelf, lens: lens, session: session, navigation: navigation)
                }
            )
        case .watching, .upToDate, .watchlist, .finished, .favourites, .stopped, .all:
            LibraryListPage(destination: destination, session: session)
        case .calendar:
            // The empty Calendar's "Your library" / "@mara’s library": the
            // shelf the web opens first, the answer's once known, else yours
            // Watching and a member's Favourites.
            LibraryCalendarPage(session: session) {
                navigation.select(Self.destination(for: session.library?.defaultShelf ?? (isOwner ? .watching : .favourites)))
            }
        case .history:
            LibraryHistoryPage(session: session)
        case .circle:
            LibraryCirclePage(session: session)
        case .year:
            LibraryYearPage(session: session)
        }
    }

    /// A link to a shelf, with a member's lens (Favourites' count opens it
    /// on New to you, as the web's `?with=new`): the shelf and lens are set
    /// before the page shows, so its first read is the lensed one.
    static func openShelf(
        _ shelf: ProfileLibrary.Shelf,
        lens: ProfileLibrary.WithFilter?,
        session: ProfileSession,
        navigation: LibraryNavigation
    ) {
        let destination = destination(for: shelf)
        if let target = destination.shelf {
            session.libraryShelf = target
            session.libraryWith = lens
        }
        navigation.select(destination)
    }

    static func destination(for shelf: ProfileLibrary.Shelf) -> LibraryDestination {
        switch shelf {
        case .upToDate: .upToDate
        case .watchlist: .watchlist
        case .finished: .finished
        case .favourites: .favourites
        case .stopped: .stopped
        case .all: .all
        case .watching, .unknown: .watching
        }
    }
}
