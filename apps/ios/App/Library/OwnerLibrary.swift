import Core
import SwiftUI

/// Your Library: the tab's plain stack, its root the same two columns as a
/// member's Library (`LibraryColumns`), in the pose's form: open wide the
/// menu beside the chosen page until the menu button puts it away; held tall
/// the menu slides over the page; closed the page fills the screen, the
/// landing first, and the shell's menu card slides in over it
/// (`LibraryClosedMenu`). What's pushed (a series, a person, a landing, a
/// member's Library) covers both columns, and Back reveals them as they
/// were (owner, 11 Dec): no column is ever hidden for a push.
///
/// One container in every pose: a turn or a fold only changes values on
/// it, so the pages pushed and their scroll stay (`SceneTurnTests`).
struct OwnerLibrary: View {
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

    var body: some View {
        #if DEBUG
        let _ = LayoutProbe.hit(.libraryBody)
        #endif
        let session = presenter.session
        let layout = LibraryNavigation.layout(for: pose)

        NavigationStack(path: $navigation.path) {
            LibraryColumns(
                navigation: navigation,
                session: session,
                facts: LibraryMenuFacts(counts: session.library?.counts),
                layout: layout,
                actions: profileActions,
                inTab: true
            )
            .seriesNavigation()
            .memberNavigation()
            .settingsNavigation()
            .landingNavigation(path: $navigation.path)
        }
        // The pose's size class, on the stack so a page pushed closed is
        // compact too.
        .environment(\.horizontalSizeClass, layout == .collapsed ? .compact : .regular)
        // Closed, the page dims under the menu sliding over it; the menu
        // itself is the shell's layer over the tab view
        // (`LibraryClosedMenu`), clear of the tab bar's inset.
        .libraryMenuScrim(isOpen: $navigation.isClosedMenuOverPage)
        .libraryClosedMenu(navigation, onShow: !closedMenuInShell)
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

    private var profileActions: LibraryProfileActions {
        LibraryProfileActions(
            presenter: presenter,
            isOwner: true,
            model: model,
            shown: navigation.shown,
            bold: legibility == .bold
        )
    }
}
