import Core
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
        /// Closed: the page fills the screen (Overview first) and the menu
        /// slides in over it from the leading Library button (owner,
        /// 10 Dec: no root list repeating Overview).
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
    /// Held tall and closed, whether the menu is slid over the page: only
    /// the viewer opens it (held tall the system's toggle or its edge swipe,
    /// closed the Library button); a pose change and a choice put it away.
    private(set) var menuOverPage = false
    /// Series and landings pushed over the destination.
    var path = NavigationPath()
    /// Open wide, the sidebar went back from a page's panel to the menu.
    private(set) var menuPinned = false
    /// Open wide, the viewer put the sidebar away for the page's full width
    /// (owner, 10 Dec). It sticks across pages and poses until the panel
    /// button brings it back; only that button moves it.
    private(set) var panelHiddenWide = false

    init(selection: LibraryDestination? = nil) {
        self.selection = selection
    }

    /// The page the detail column shows: held tall and open wide always
    /// have one, so until the viewer picks, it's Overview.
    var shown: LibraryDestination { selection ?? .overview }

    /// Whether Overview draws your full identity at its top: wherever the
    /// menu, which carries the compact one, isn't beside it
    /// (LIBRARY-STRUCTURE-10DEC): closed, held tall (the menu slides over
    /// it or is away), open wide with the panel put away. So the identity
    /// shows once.
    /// Read from `visibility(in:)`, the one rule for whether the sidebar
    /// shows beside the page.
    func overviewShowsIdentity(in layout: Layout) -> Bool {
        layout != .sideBySide || visibility(in: layout) == .detailOnly
    }

    /// The one rule for where a page's own controls go (Calendar's months,
    /// History's sources and months, Your year's years): in the sidebar,
    /// in place of the menu, while the pose has the page's panel and the
    /// sidebar is free to show it beside the page; in the page otherwise:
    /// closed, open wide with the panel put away, after "Library" went back
    /// to the menu, or with a series pushed over the page (the
    /// sidebar then shows the menu, not the panel of a page out of sight).
    /// Held tall the panel slides in from the one leading button (owner,
    /// 9 Dec). A function of the pose the body reads, so the first frame
    /// never mounts a panel the pose doesn't have. The split view hands it
    /// to the pages as `librarySidebarHostsPanel`.
    func sidebarShowsPanel(in layout: Layout) -> Bool {
        let free = switch layout {
        case .collapsed: false
        case .sideBySide: !panelHiddenWide && !menuPinned && path.isEmpty
        case .slideOver: !menuPinned && path.isEmpty
        }
        return free && Self.hasPanel(shown, in: layout)
    }

    var sidebarShowsPanel: Bool { sidebarShowsPanel(in: layout) }

    /// A pick in the sidebar's panel: held tall the sidebar slides away to
    /// show it, as a menu choice does; open wide it stays beside the page.
    func panelPicked() {
        if layout == .slideOver { menuOverPage = false }
    }

    /// The pages with a panel of their own. Held tall it slides in from the
    /// leading button like the menu, Your year's years too (owner, 10 Dec:
    /// no pills and sheet held tall); closed each page draws its own.
    static func hasPanel(_ destination: LibraryDestination, in layout: Layout) -> Bool {
        switch destination {
        case .calendar, .history, .year: layout != .collapsed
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
        switch layout {
        case .collapsed: .all
        case .slideOver: menuOverPage ? .all : .detailOnly
        case .sideBySide: panelHiddenWide ? .detailOnly : .all
        }
    }

    /// The split view's write through its binding: held tall, the viewer's
    /// toggle or edge swipe opening or closing the menu. Only an explicit
    /// column opens it: `.automatic` is the style's own default, the page.
    /// Open wide and collapsed the split view never decides it, so a write
    /// there (a collapse, a fold or a size-class change settling) changes
    /// nothing: open wide only the panel button moves the sidebar.
    func setVisibility(_ visibility: NavigationSplitViewVisibility, in layout: Layout) {
        #if DEBUG
        LayoutProbe.hit(.visibilityWrite)
        #endif
        guard layout == .slideOver else { return }
        // An equal value isn't written: an `@Observable` write notifies
        // whatever read it, equal or not, and the split view writes its
        // binding during its own layout.
        let next = visibility == .all || visibility == .doubleColumn
        guard next != menuOverPage else { return }
        #if DEBUG
        LayoutProbe.hit(.visibilityChange)
        #endif
        menuOverPage = next
    }

    /// Open wide, the panel button: the sidebar away for the page's full
    /// width, or back beside it.
    func togglePanel() {
        panelHiddenWide.toggle()
    }

    /// The model's own view of the visibility, for actions and tests.
    var columnVisibility: NavigationSplitViewVisibility {
        get { visibility(in: layout) }
        set { setVisibility(newValue, in: layout) }
    }

    /// The window's pose changed: held tall starts on the page with the menu
    /// put away; open wide shows it beside the page.
    func adopt(_ next: Layout) {
        #if DEBUG
        LayoutProbe.hit(.adopt)
        #endif
        // Only a new pose writes: equal writes still notify readers.
        guard next != layout else { return }
        #if DEBUG
        LayoutProbe.hit(.adoptChange)
        #endif
        if menuOverPage { menuOverPage = false }
        layout = next
    }

    /// A menu row: that page, with nothing pushed on
    /// it. Held tall the menu slides away to show it.
    func select(_ destination: LibraryDestination) {
        if selection != destination || !path.isEmpty {
            path = NavigationPath()
        }
        selection = destination
        menuPinned = false
        menuOverPage = false
    }

    /// History shown from one source, or from all (nil), asked for from
    /// outside the Library (Home's sync note, the web's `?from=`): the
    /// Library's session applies it (`LibraryRoot`). A new request each time,
    /// so the same source asked again still applies.
    struct HistoryRequest: Equatable {
        let id = UUID()
        let source: ProfileWatchSource?
    }

    private(set) var historyRequest: HistoryRequest?

    /// History, filtered by `source` (nil: everything).
    func showHistory(from source: ProfileWatchSource?) {
        select(.history)
        historyRequest = HistoryRequest(source: source)
    }

    /// A route pushed over the page (a series, a landing).
    func push(_ route: some Hashable) {
        path.append(route)
    }

    /// Signed out: nothing pushed; closed, back to Overview, the tab's
    /// first page, with the menu put away.
    func popToRoot() {
        path = NavigationPath()
        guard layout == .collapsed else { return }
        selection = nil
        if menuOverPage { menuOverPage = false }
    }

    /// Closed, whether the menu is slid in over the page.
    var isClosedMenuOpen: Bool { layout == .collapsed && menuOverPage }

    /// Closed, the Library button or a tap outside the menu.
    func setClosedMenu(_ open: Bool) {
        guard layout == .collapsed, open != menuOverPage else { return }
        menuOverPage = open
    }
}
