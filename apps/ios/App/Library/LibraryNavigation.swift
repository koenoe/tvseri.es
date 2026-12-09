import SwiftUI

/// Where the Library tab is: the chosen destination, whether the collapsed
/// split view shows it or the root list, and what's pushed on top of it.
/// Held above the split view (in the shell), so folding, which swaps the
/// split view between its collapsed and side-by-side forms, keeps all three.
@MainActor
@Observable
final class LibraryNavigation {
    /// The destination the viewer chose; nil until they choose one.
    private(set) var selection: LibraryDestination?
    /// Collapsed (closed and held tall): the root list or the chosen page.
    var compactColumn = NavigationSplitViewColumn.sidebar
    /// Series and members pushed over the destination.
    var path = NavigationPath()

    init(selection: LibraryDestination? = nil) {
        self.selection = selection
        if selection != nil { compactColumn = .detail }
    }

    /// The page the detail column shows: open wide always has one, so
    /// until the viewer picks, it's Up next.
    var shown: LibraryDestination { selection ?? .upNext }

    /// A menu row or the root list's row: that page, with nothing pushed on it.
    func select(_ destination: LibraryDestination) {
        if selection != destination || !path.isEmpty {
            path = NavigationPath()
        }
        selection = destination
        compactColumn = .detail
    }

    /// A route pushed over the page (a series, a member): collapsed at the
    /// root, it lands on the page shown beneath it.
    func push(_ route: some Hashable) {
        path.append(route)
        compactColumn = .detail
    }

    /// Back to the root list (collapsed) or the menu's first page.
    func popToRoot() {
        path = NavigationPath()
        compactColumn = .sidebar
    }
}
