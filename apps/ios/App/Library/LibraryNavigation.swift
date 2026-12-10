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
    /// Held tall, whether the menu is slid over the page: only the viewer
    /// opens it (the system's toggle or its edge swipe); a pose change and
    /// a choice put it away.
    private(set) var menuOverPage = false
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
    /// Like the visibility, a function of the pose the body reads, so the
    /// first frame never mounts a panel the pose doesn't have (its read
    /// started and called off a frame later).
    func sidebarShowsPanel(in layout: Layout) -> Bool {
        layout != .collapsed && !menuPinned && Self.hasPanel(shown, in: layout)
    }

    var sidebarShowsPanel: Bool { sidebarShowsPanel(in: layout) }

    /// Whether the pages leave their panel to the sidebar: whenever there is
    /// one (open wide and held tall). Closed, a page slides in its own.
    /// Your year's years are the one exception: in the page (its pills)
    /// unless its Years panel is beside it now.
    func sidebarHostsPanels(in layout: Layout) -> Bool {
        guard layout != .collapsed else { return false }
        return shown == .year ? sidebarShowsPanel(in: layout) : true
    }

    var sidebarHostsPanels: Bool { sidebarHostsPanels(in: layout) }

    /// A pick in the sidebar's panel: held tall the sidebar slides away to
    /// show it, as a menu choice does; open wide it stays beside the page.
    func panelPicked() {
        if layout == .slideOver { menuOverPage = false }
    }

    /// Your year's Years panel only open wide: held tall the page keeps its
    /// pills and the slide-over keeps the menu (the web's phone and tablet
    /// form; the one exception to the slide-over hosting the panel).
    static func hasPanel(_ destination: LibraryDestination, in layout: Layout) -> Bool {
        switch destination {
        case .calendar, .history: layout != .collapsed
        case .year: layout == .sideBySide
        default: false
        }
    }

    /// The panel's "Library": back to the menu beside the same page.
    func showMenu() {
        menuPinned = true
    }

    /// Whether the menu slides over the page now (held tall, toggled open).
    var isMenuOverPage: Bool { layout == .slideOver && menuOverPage }

    /// The split view's visibility for `layout`, the pose the body reads:
    /// a function of the pose and the viewer's choice, so the first frame
    /// is right before any `adopt`. Held tall the page shows with the menu
    /// put away until the viewer opens it; open wide and collapsed, both
    /// columns.
    func visibility(in layout: Layout) -> NavigationSplitViewVisibility {
        layout == .slideOver && !menuOverPage ? .detailOnly : .all
    }

    /// The split view's write through its binding: held tall, the viewer's
    /// toggle or edge swipe opening or closing the menu. Only an explicit
    /// column opens it: `.automatic` is the style's own default, the page.
    /// Open wide and collapsed the visibility is fixed, so a write there (a
    /// collapse or a size-class change settling) changes nothing.
    func setVisibility(_ visibility: NavigationSplitViewVisibility, in layout: Layout) {
        guard layout == .slideOver else { return }
        menuOverPage = visibility == .all || visibility == .doubleColumn
    }

    /// The model's own view of the visibility, for actions and tests.
    var columnVisibility: NavigationSplitViewVisibility {
        get { visibility(in: layout) }
        set { setVisibility(newValue, in: layout) }
    }

    /// The window's pose changed: held tall starts on the page with the menu
    /// put away; open wide shows it beside the page.
    func adopt(_ next: Layout) {
        if next != layout { menuOverPage = false }
        layout = next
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
        menuOverPage = false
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
