import Core
import SwiftUI

/// The Library as the system's split view, in the pose's form
/// (`LibraryNavigation.Layout`): open wide, the menu beside the chosen page
/// until the menu button puts it away for the page's full width; held tall,
/// the page fills the screen and the menu slides over it from the leading
/// edge, as Mail's on the Duo, never a split at the fold. Closed it is a
/// stack, not a collapsed split view (whose root list would repeat the
/// landing): the page fills the screen, the landing first, and the menu
/// slides in over it. In every pose the app's own menu button
/// (`LibraryPanelButton`) moves the menu, never the system's toggle.
///
/// Yours alone: a member's Library is pushed on the stack it was opened
/// from, and a split view can't be pushed (`MemberLibraryScreen` lays the
/// same menu and pages out by the same `LibraryNavigation` rules).
struct LibrarySplitView: View {
    @Bindable var navigation: LibraryNavigation
    let presenter: ProfilePresenter
    /// The stack's push for the overlays the host presents outside the
    /// stacks (`libraryScope`); inside them `landingNavigation`'s own, on
    /// the same path.
    @State private var navigator: DiscoverNavigator

    init(navigation: LibraryNavigation, presenter: ProfilePresenter) {
        self.navigation = navigation
        self.presenter = presenter
        let navigator = DiscoverNavigator()
        navigator.attach(Bindable(navigation).path)
        _navigator = State(initialValue: navigator)
    }
    @Environment(AppModel.self) private var model
    @Environment(\.pose) private var pose
    @Environment(\.legibilityWeight) private var legibility
    @Environment(\.libraryClosedMenuInShell) private var closedMenuInShell
    @Environment(\.tabOnShow) private var tabOnShow

    var body: some View {
        #if DEBUG
        let _ = LayoutProbe.hit(.splitBody)
        #endif
        let session = presenter.session
        let layout = Self.layout(for: pose)
        let collapsed = layout == .collapsed
        let facts = LibraryMenuFacts(counts: session.library?.counts)
        // Open wide whatever is pushed (a series, a person, a landing, a
        // member's Library) takes the full width, as from Home (owner,
        // 11 Dec): the sidebar makes way while it's there and Back brings
        // it back, the page under it as it was.
        let visibility = $navigation[visibilityIn: layout, covered: !navigation.path.isEmpty]

        Group {
            if collapsed {
                closedStack(session: session)
            } else {
                split(session: session, facts: facts, layout: layout, visibility: visibility)
            }
        }
        .libraryScope(
            navigation: navigation,
            presenter: presenter,
            isOwner: true,
            layout: layout,
            navigator: navigator
        )
        // This render's path, as `landingNavigation` hands its own: one
        // attached once read an old path and a push replaced the stack.
        .onChange(of: navigation.path.count) { _, _ in navigator.attach($navigation.path) }
    }

    /// Held tall and open wide: the split view, the menu in the sidebar on
    /// every page. The sidebar is navigation only: a page's options are a
    /// sheet from its toolbar.
    private func split(
        session: ProfileSession,
        facts: LibraryMenuFacts,
        layout: LibraryNavigation.Layout,
        visibility: Binding<NavigationSplitViewVisibility>
    ) -> some View {
        NavigationSplitView(columnVisibility: visibility) {
            LibraryMenu(session: session, facts: facts)
            .librarySidebar()
            .navigationTitle(Text(.tabLibrary))
            .toolbarTitleDisplayMode(.inline)
            .toolbar(removing: .title)
            // The menu button is the app's own, on the page's bar.
            .toolbar(removing: .sidebarToggle)
            // The column's own bar: the menu button leading, Settings
            // trailing (owner, 11 Dec).
            .tabToolbar {
                LibraryPanelButton.item()
                LibrarySettingsItem()
            }
            // Held tall, the menu covers about 60% of the page, as Mail's;
            // open wide it is the system's 320 beside the page
            // (`LibrarySidebarWidthTests`). A constant per pose, never a
            // measurement. Outside the toggle's removal:
            // under it the split view never sees the width and slid a 320
            // column over the page held tall.
            .navigationSplitViewColumnWidth(LibrarySidebarSurface.column(slideOver: layout == .slideOver))
        } detail: {
            NavigationStack(path: $navigation.path) {
                LibraryDestinationView(destination: navigation.shown, session: session)
                    .id(navigation.shown)
                    // The detail column too: its own host, under the keyboard.
                    .ignoresSafeArea(.keyboard)
                    .environment(\.librarySidebarBeside, layout == .sideBySide && !navigation.panelHiddenWide)
                    // A page's bar holds only the page's own actions: Settings
                    // tops the menu's own column, Follow is the landing's.
                    .tabToolbar {
                        // Open wide the sidebar's bar holds it while the
                        // sidebar shows.
                        LibraryPanelButton.item(isHidden: layout == .sideBySide && !navigation.panelHiddenWide)
                        LibraryIdentityPill.item(session: session, isHidden: !navigation.identityInBar(in: layout))
                        profileActions
                    }
                    .seriesNavigation()
                    .memberNavigation()
                    .landingNavigation(path: $navigation.path)
            }
        }
        .modifier(LibrarySplitStyle(slideOver: layout == .slideOver))
        .environment(\.horizontalSizeClass, .regular)
    }

    /// Closed: the shown page (the landing first) in a stack, the menu sliding
    /// in over it from the leading Library button, as held tall. The page
    /// dims here; the menu itself is the shell's layer over the tab view
    /// (`LibraryClosedMenu`), clear of the tab bar's inset.
    private func closedStack(session: ProfileSession) -> some View {
        NavigationStack(path: $navigation.path) {
            LibraryDestinationView(destination: navigation.shown, session: session)
                .id(navigation.shown)
                .ignoresSafeArea(.keyboard)
                .tabToolbar { profileActions }
                // The menu over the page is modal (owner, 11 Dec): the page's
                // actions leave the bar while it shows, as on a tab not on
                // show, so the Duo's vertical bar offers nothing under it.
                // The menu only opens over the root page (`isClosedMenuOverPage`).
                .environment(\.tabOnShow, tabOnShow && !navigation.isClosedMenuOverPage)
                // Outside that switch: the menu button alone holds the bar's
                // height, and with every item away the bar collapsed and the
                // page jumped up the moment the menu began to open. It stays
                // under the scrim and the card's own button, out of reach.
                .tabToolbar {
                    LibraryPanelButton.item()
                    // Leaves with the page's actions while the menu is open
                    // (`identityInBar`), beside the button that stays.
                    LibraryIdentityPill.item(session: session, isHidden: !navigation.identityInBar(in: .collapsed))
                }
                .seriesNavigation()
                .memberNavigation()
                .landingNavigation(path: $navigation.path)
        }
        .libraryMenuScrim(isOpen: $navigation.isClosedMenuOverPage)
        .libraryClosedMenu(navigation, onShow: !closedMenuInShell)
        .environment(\.horizontalSizeClass, .compact)
    }

    private var profileActions: LibraryProfileActions {
        LibraryProfileActions(
            presenter: presenter,
            isOwner: true,
            model: model,
            shown: navigation.shown,
            bold: legibility == .bold
        )
    }

    static func layout(for pose: Pose) -> LibraryNavigation.Layout {
        switch pose {
        case .closed: .collapsed
        case .tall: .slideOver
        case .wide: .sideBySide
        }
    }
}

/// Held tall the menu overlays the page (`prominentDetail`); open wide it
/// shares the screen (`balanced`). The styles are separate types, so the
/// choice is a branch.
private struct LibrarySplitStyle: ViewModifier {
    let slideOver: Bool

    func body(content: Content) -> some View {
        if slideOver {
            content.navigationSplitViewStyle(.prominentDetail)
        } else {
            content.navigationSplitViewStyle(.balanced)
        }
    }
}
