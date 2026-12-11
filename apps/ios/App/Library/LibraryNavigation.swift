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
        /// Closed: the page fills the screen (the landing first) and the menu
        /// slides in over it from the menu button; no root list repeating
        /// the landing.
        case collapsed
        /// Held tall: the page fills the screen and the menu slides over it
        /// from the leading edge, as Mail's on the Duo.
        case slideOver
        /// Open wide: the menu always beside the page.
        case sideBySide
    }

    /// The destination the viewer chose; nil until they choose one.
    private(set) var selection: LibraryDestination?
    private(set) var layout = Layout.sideBySide
    /// Held tall and closed, whether the menu is slid over the page: only
    /// the viewer opens it (the menu button, or held tall the split view's
    /// edge swipe); a pose change and a choice put it away.
    private(set) var menuOverPage = false
    /// Series and landings pushed over the destination. A push (one append,
    /// `DiscoverNavigator.open` or a link) puts the menu away: closed it lies
    /// over the whole stack.
    var path: NavigationPath {
        get { stack }
        set {
            if newValue.count > stack.count, menuOverPage { menuOverPage = false }
            stack = newValue
        }
    }
    private var stack = NavigationPath()
    /// Open wide, the viewer closed the sidebar (open by default) for the
    /// page's room. The one remembered choice: it sticks across pages and
    /// folds for the session until the menu button reopens it. Held tall and
    /// closed the menu is an overlay, so it starts hidden in every pose
    /// change and a pick puts it away (`menuOverPage`).
    private(set) var panelHiddenWide = false
    /// Open wide, the identity pill's step in or out of the page's bar as
    /// the sidebar goes or comes (`LibraryPillStep`), set with the toggle so
    /// no frame shows the bar without it.
    private(set) var pillStep = LibraryPillStep.still
    @ObservationIgnored private var pillSettle: Task<Void, Never>?

    init(selection: LibraryDestination? = nil, panelHiddenWide: Bool = false) {
        self.selection = selection
        self.panelHiddenWide = panelHiddenWide
    }

    /// A member's Library takes a pick onto the stack where Back must find
    /// their landing first (`MemberLibraries.route`): true when it did.
    @ObservationIgnored var routesPick: ((LibraryDestination) -> Bool)?

    /// The page shown: the landing (`.overview`, the profile's own page,
    /// reached from the identity at the menu's head) until the viewer picks.
    var shown: LibraryDestination { selection ?? .overview }

    /// Whether the page's bar carries the identity pill
    /// (`LibraryIdentityPill`): whenever the menu, which heads with the
    /// identity, isn't on screen (owner, 11 Dec: the pill follows the
    /// sidebar, not the pose). Closed and held tall while the menu is away,
    /// open wide while the sidebar is closed. Keyed on `layout`, the pose the
    /// body reads, so a fold never shows it with the menu.
    func identityInBar(in layout: Layout) -> Bool {
        layout == .sideBySide ? panelHiddenWide : !menuOverPage
    }

    /// Whether the menu slides over the page now (held tall, toggled open);
    /// a tap outside it writes false.
    var isMenuOverPage: Bool {
        get { layout == .slideOver && menuOverPage }
        set { setVisibility(newValue ? .all : .detailOnly, in: layout) }
    }

    /// The split view's visibility for `layout`, the pose the body reads:
    /// a function of the pose and the viewer's choice, so the first frame
    /// is right before any `adopt`. Held tall the page shows with the menu
    /// put away until the viewer opens it; open wide beside the page until
    /// the viewer closes it; closed, the page alone (the menu is the
    /// shell's card over it, never the split view's column).
    func visibility(in layout: Layout) -> NavigationSplitViewVisibility {
        switch layout {
        case .collapsed: .detailOnly
        case .slideOver: menuOverPage ? .all : .detailOnly
        case .sideBySide: panelHiddenWide ? .detailOnly : .all
        }
    }

    /// The split view's write through its binding: held tall, the viewer's
    /// edge swipe or a tap beside the menu opening or closing it. Only an explicit
    /// column opens it: `.automatic` is the style's own default, the page.
    /// Open wide and collapsed the split view never decides it, so a write
    /// there (a collapse, a fold or a size-class change settling) changes
    /// nothing: open wide only the menu button moves the sidebar.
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

    /// Whether the menu shows: beside the page open wide, over it held
    /// tall and closed.
    var menuShown: Bool {
        layout == .sideBySide ? !panelHiddenWide : menuOverPage
    }

    /// The menu button (`LibraryPanelButton`), the same in every pose: open
    /// wide the sidebar closed for the page's room or back beside it; held
    /// tall and closed the menu over the page, or away.
    func toggleMenu() {
        if layout == .sideBySide {
            panelHiddenWide.toggle()
            stepPill(arriving: panelHiddenWide)
        } else {
            menuOverPage.toggle()
        }
    }

    /// Whether the pill's bar item is away: out of the bar only once it has
    /// faded (`LibraryPillStep.leaving`).
    func pillItemHidden(in layout: Layout) -> Bool {
        !identityInBar(in: layout) && pillStep != .leaving
    }

    /// Whether the pill shows in its item: not while it fades out, nor
    /// while it waits for the sidebar to clear its place.
    func pillShown(in layout: Layout) -> Bool {
        identityInBar(in: layout) && pillStep == .still
    }

    private func stepPill(arriving: Bool) {
        pillSettle?.cancel()
        pillStep = arriving ? .arriving : .leaving
        let wait = arriving ? LibraryPillStep.arrivalDelay : LibraryPillStep.leaveDuration
        pillSettle = Task { @MainActor [weak self] in
            try? await Task.sleep(for: .seconds(wait))
            guard !Task.isCancelled, let self else { return }
            // Faded, the item leaves the bar (held at its height, so nothing
            // moves); arriving, the pill fades up (`LibraryPillStepEffect`).
            self.pillStep = .still
        }
    }

    /// The model's own view of the visibility, for actions and tests.
    var columnVisibility: NavigationSplitViewVisibility {
        get { visibility(in: layout) }
        set { setVisibility(newValue, in: layout) }
    }

    /// The split view's binding (`$navigation[visibilityIn:covered:]`).
    /// Keyed on the pose the body reads rather than `layout`, which `adopt`
    /// sets only after that body: the split view never sees a form from
    /// before a turn. Open wide a page pushed over yours (a series, a
    /// person, a landing, a member's Library with their own menu) takes the
    /// full width, so your menu goes while it's there (read, never
    /// written: your place stays).
    subscript(visibilityIn layout: Layout, covered covered: Bool) -> NavigationSplitViewVisibility {
        get { covered && layout == .sideBySide ? .detailOnly : visibility(in: layout) }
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
        if let routesPick, routesPick(destination) { return }
        if selection != destination || !path.isEmpty {
            path = NavigationPath()
        }
        selection = destination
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

    /// Signed out: nothing pushed; closed, back to the landing, the tab's
    /// first page, with the menu put away.
    func popToRoot() {
        path = NavigationPath()
        guard layout == .collapsed else { return }
        selection = nil
        if menuOverPage { menuOverPage = false }
    }

    /// Closed, whether the menu is slid in over the page.
    var isClosedMenuOpen: Bool {
        get { layout == .collapsed && menuOverPage }
        set { setClosedMenu(newValue) }
    }

    /// Closed, the menu over the stack: only over your page, never over
    /// what's pushed on it (a member's Library opened from a row writes the
    /// path, not `push`).
    var isClosedMenuOverPage: Bool {
        get { isClosedMenuOpen && path.isEmpty }
        set { setClosedMenu(newValue) }
    }

    /// Closed, the Library button or a tap outside the menu.
    func setClosedMenu(_ open: Bool) {
        guard layout == .collapsed, open != menuOverPage else { return }
        menuOverPage = open
    }
}
