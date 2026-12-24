import Core
import SwiftUI

/// Where a Library is: the chosen destination, how the menu shows, and
/// what's pushed on top of the page. Held above the Library (yours in the
/// shell), so folding and turning, which change the columns' form, keep all
/// of it.
@MainActor
@Observable
final class LibraryNavigation {
    /// How the columns lay out the menu for the window's pose
    /// (`LibraryColumns`).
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
    /// the viewer opens it (the menu button); a pose change and a choice
    /// put it away.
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

    /// Settings held down in the bar: its circle on the menu's card answers
    /// (`LibrarySettingsGear`).
    var settingsPressed = false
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
        get { Self.both(layout == .slideOver, menuOverPage) }
        set {
            guard layout == .slideOver, newValue != menuOverPage else { return }
            menuOverPage = newValue
        }
    }

    /// Whether a menu covers the page: held tall or closed, toggled open.
    /// It's modal in every pose (owner, 11 Dec), so the page's bar actions
    /// leave the bar while it shows and nothing under it is in reach.
    var menuCoversPage: Bool {
        let tall = isMenuOverPage
        let closed = isClosedMenuOverPage
        return tall || closed
    }

    /// Whether the menu shows: beside the page open wide, over it held
    /// tall and closed.
    var menuShown: Bool {
        let hiddenWide = panelHiddenWide
        let over = menuOverPage
        return layout == .sideBySide ? !hiddenWide : over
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

    /// `a && b` with both read. A view reads these getters in its body and
    /// follows only what it read: short-circuited, a body run before the
    /// first `adopt` (layout still `.sideBySide`) never read `menuOverPage`,
    /// and the adopt's write can land before the body's tracking is in
    /// place, so the closed menu missed the tap that opened it (its dim
    /// showed, the card didn't: 2 of 32 opens, 12 Dec).
    private static func both(_ a: Bool, _ b: Bool) -> Bool { a && b }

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

    /// The pose's layout: closed the page with the menu sliding in, held
    /// tall the menu sliding over the page, open wide beside it.
    static func layout(for pose: Pose) -> Layout {
        switch pose {
        case .closed: .collapsed
        case .tall: .slideOver
        case .wide: .sideBySide
        }
    }

    /// A link to a shelf, with a member's lens (Favourites' count opens it
    /// on New to you, as the web's `?with=new`): the shelf and lens are set
    /// before the page shows, so its first read is the lensed one.
    func open(_ shelf: ProfileLibrary.Shelf, lens: ProfileLibrary.WithFilter? = nil, in session: ProfileSession) {
        let destination = LibraryDestination(shelf: shelf)
        if let target = destination.shelf {
            session.libraryShelf = target
            session.libraryWith = lens
        }
        select(destination)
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

    /// The request, once: applied again with the tab's next appearance it
    /// would undo the source picked in History since.
    func takeHistoryRequest(for owner: ProfileSession) -> HistoryRequest? {
        guard !owner.isUnnamed, let request = historyRequest else { return nil }
        historyRequest = nil
        return request
    }

    /// History, filtered by `source` (nil: everything).
    func showHistory(from source: ProfileWatchSource?) {
        select(.history)
        historyRequest = HistoryRequest(source: source)
    }

    /// Signed out: nothing pushed; closed, back to the landing, the tab's
    /// first page, with the menu put away.
    func popToRoot() {
        path = NavigationPath()
        historyRequest = nil
        guard layout == .collapsed else { return }
        selection = nil
        if menuOverPage { menuOverPage = false }
    }

    /// Closed, whether the menu is slid in over the page.
    var isClosedMenuOpen: Bool {
        get { Self.both(layout == .collapsed, menuOverPage) }
        set { setClosedMenu(newValue) }
    }

    /// Closed, the menu over the stack: only over your page, never over
    /// what's pushed on it (a member's Library opened from a row writes the
    /// path, not `push`).
    var isClosedMenuOverPage: Bool {
        get { Self.both(isClosedMenuOpen, path.isEmpty) }
        set { setClosedMenu(newValue) }
    }

    /// Closed, the Library button or a tap outside the menu.
    func setClosedMenu(_ open: Bool) {
        guard layout == .collapsed, open != menuOverPage else { return }
        menuOverPage = open
    }
}
