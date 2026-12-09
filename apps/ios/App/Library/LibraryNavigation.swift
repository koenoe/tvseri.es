import SwiftUI

/// Where the Library tab is: the chosen destination, how the split view
/// shows the menu, and what's pushed on top of the page. Held above the
/// split view (in the shell), so folding and turning, which change the split
/// view's form, keep all of it.
@MainActor
@Observable
final class LibraryNavigation {
    /// How the split view lays out the menu for the window's pose.
    enum Layout {
        /// Closed: collapsed as iOS does, the root list pushing each page.
        case collapsed
        /// Held tall: the page fills the screen and the menu slides over it
        /// from the leading edge, as Mail on the Duo (owner, 9 Dec).
        case slideOver
        /// Open wide: the menu always beside the page.
        case sideBySide
    }

    /// The destination the viewer chose; nil until they choose one.
    private(set) var selection: LibraryDestination?
    private(set) var layout = Layout.sideBySide
    /// Collapsed: the root list or the chosen page.
    var compactColumn = NavigationSplitViewColumn.sidebar
    /// Held tall the system's sidebar toggle sets this; open wide it's `.all`.
    var columnVisibility = NavigationSplitViewVisibility.all
    /// Series and members pushed over the destination.
    var path = NavigationPath()
    /// Open wide, the sidebar went back from a page's panel to the menu.
    private(set) var menuPinned = false

    init(selection: LibraryDestination? = nil) {
        self.selection = selection
        if selection != nil { compactColumn = .detail }
    }

    /// The page the detail column shows: held tall and open wide always
    /// have one, so until the viewer picks, it's Up next.
    var shown: LibraryDestination { selection ?? .upNext }

    /// Open wide and held tall, the sidebar holds the shown page's own panel
    /// (Calendar's month grid, History's months) in place of the menu, until
    /// "Library" goes back to it: held tall it slides in with it from the one
    /// leading button (owner, 9 Dec), never a second slider on the page.
    var sidebarShowsPanel: Bool {
        layout != .collapsed && !menuPinned && Self.hasPanel(shown)
    }

    /// Whether the pages leave their panel to the sidebar: whenever there is
    /// one (open wide and held tall). Closed, a page slides in its own.
    var sidebarHostsPanels: Bool { layout != .collapsed }

    /// A pick in the sidebar's panel: held tall the sidebar slides away to
    /// show it, as a menu choice does; open wide it stays beside the page.
    func panelPicked() {
        if layout == .slideOver { columnVisibility = .detailOnly }
    }

    static func hasPanel(_ destination: LibraryDestination) -> Bool {
        destination == .calendar || destination == .history
    }

    /// The panel's "Library": back to the menu beside the same page.
    func showMenu() {
        menuPinned = true
    }

    /// Whether the menu slides over the page now (held tall, toggled open).
    var isMenuOverPage: Bool { layout == .slideOver && columnVisibility != .detailOnly }

    /// The window's pose changed: held tall starts on the page with the menu
    /// put away; open wide shows it beside the page.
    func adopt(_ next: Layout) {
        layout = next
        switch next {
        case .slideOver: columnVisibility = .detailOnly
        case .sideBySide, .collapsed: columnVisibility = .all
        }
    }

    /// A menu row or the root list's row: that page, with nothing pushed on
    /// it. Held tall the menu slides away to show it.
    func select(_ destination: LibraryDestination) {
        if selection != destination || !path.isEmpty {
            path = NavigationPath()
        }
        selection = destination
        compactColumn = .detail
        menuPinned = false
        if layout == .slideOver {
            columnVisibility = .detailOnly
        }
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
