import Core
import SwiftUI

/// The Library as the system's split view, in the pose's form
/// (`LibraryNavigation.Layout`): open wide, the menu beside the chosen page
/// until the menu button puts it away for the page's full width; held tall,
/// the page fills the screen and the menu slides over it from the leading
/// edge, as Mail's on the Duo, never a split at the fold. Closed the page
/// fills the screen, the landing first, and the menu card slides in over it
/// (`LibraryClosedMenu`). In every pose the app's own menu button
/// (`LibraryPanelButton`) moves the menu, never the system's toggle.
///
/// One container in every pose (owner, 11 Dec): the same split view, held
/// regular so it never collapses (a collapsed one's root list repeats the
/// landing), with the same stack and path in its detail. A turn or a fold
/// only changes values on it, so the pages pushed and their scroll stay
/// (`SceneTurnTests`); a container per pose built them again.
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
        let facts = LibraryMenuFacts(counts: session.library?.counts)
        // Open wide whatever is pushed (a series, a person, a landing, a
        // member's Library) takes the full width, as from Home (owner,
        // 11 Dec): the sidebar makes way while it's there and Back brings
        // it back, the page under it as it was.
        let visibility = $navigation[visibilityIn: layout, covered: !navigation.path.isEmpty]

        split(session: session, facts: facts, layout: layout, visibility: visibility)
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

    /// The split view in every pose: held tall and open wide the menu in
    /// its sidebar on every page; closed the page alone. The sidebar is navigation only: a page's options are a
    /// sheet from its toolbar.
    private func split(
        session: ProfileSession,
        facts: LibraryMenuFacts,
        layout: LibraryNavigation.Layout,
        visibility: Binding<NavigationSplitViewVisibility>
    ) -> some View {
        let sidebarBeside = layout == .sideBySide && !navigation.panelHiddenWide
        return NavigationSplitView(columnVisibility: visibility) {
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
            // Closed the column stays out of sight behind the page (the menu
            // is the shell's card): its bar's items and rows are out of
            // reach and unread there, as on a tab not on show.
            .environment(\.tabOnShow, tabOnShow && layout != .collapsed)
            .accessibilityHidden(layout == .collapsed)
        } detail: {
            NavigationStack(path: $navigation.path) {
                LibraryShownPage(destination: navigation.shown, session: session, sidebarBeside: sidebarBeside)
                    // A page's bar holds only the page's own actions: Settings
                    // tops the menu's own column, Follow is the landing's.
                    .tabToolbar { profileActions }
                    // Closed, the menu over the page is modal (owner, 11 Dec):
                    // the page's actions leave the bar while it shows, as on a
                    // tab not on show, so the Duo's vertical bar offers nothing
                    // under it. The menu only opens over the root page
                    // (`isClosedMenuOverPage`), and only closed.
                    .environment(\.tabOnShow, tabOnShow && !navigation.isClosedMenuOverPage)
                    // Outside that switch: the menu button alone holds the
                    // bar's height, and with every item away the bar collapsed
                    // and the page jumped up the moment the closed menu began
                    // to open. It stays under the scrim and the card's own
                    // button, out of reach.
                    .tabToolbar {
                        // Open wide the sidebar's bar holds it while the
                        // sidebar shows...
                        LibraryPanelButton.item(isHidden: sidebarBeside)
                        // ...and the page's empty bar keeps its height, so
                        // the bar never snaps; the page reaches up to the
                        // sidebar's bar by its own top room
                        // (`libraryPageLevelWithBar`).
                        LibraryPanelButton.barHold(isHidden: !sidebarBeside)
                        // Leaves with the page's actions while the menu is
                        // open (`identityInBar`), beside the button that stays.
                        LibraryIdentityPill.item(session: session, isHidden: navigation.pillItemHidden(in: layout), shown: navigation.pillShown(in: layout))
                    }
                    .seriesNavigation()
                    .memberNavigation()
                    .landingNavigation(path: $navigation.path)
            }
            // The pose's size class for the pages, on the stack so a page
            // pushed closed is compact too; the split view itself stays
            // regular in every pose (`split`).
            .environment(\.horizontalSizeClass, layout == .collapsed ? .compact : .regular)
            // Closed, the page dims under the menu sliding over it; the menu
            // itself is the shell's layer over the tab view
            // (`LibraryClosedMenu`), clear of the tab bar's inset. Inert
            // held tall and open wide.
            .libraryMenuScrim(isOpen: $navigation.isClosedMenuOverPage)
            .libraryClosedMenu(navigation, onShow: !closedMenuInShell)
            // In the detail column, where the split view is its controller's.
            .background { LibrarySplitForm(layout: layout, state: visibility.wrappedValue) }
        }
        .navigationSplitViewStyle(.prominentDetail)
        // The soft fade under the bar, as every other page's: a split view's
        // columns take the hard edge, a dark band under the bar once a page
        // scrolls (owner, 11 Dec).
        .scrollEdgeEffectStyle(.soft, for: .top)
        // Regular in every pose, closed too: a compact split view collapses
        // to a stack of its own, and the switch rebuilt the pages.
        .environment(\.horizontalSizeClass, .regular)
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

/// The split view's form per pose without a second container: held tall
/// (and closed) the menu overlays the page, open wide it sits beside it.
/// SwiftUI's styles are separate types, so a style per pose was a branch
/// that built the split view, its stack and the pages on it again at every
/// turn (`SceneTurnTests`). The style stays `prominentDetail` in every pose
/// and open wide the split view underneath is told to tile instead.
/// SwiftUI writes its style's behaviour back on its own updates, so this
/// writes it again after every one that moves the columns (`state`).
/// Closed the split view's edge swipe is off: the menu there is the shell's
/// card from the menu button, never the column.
private struct LibrarySplitForm: UIViewRepresentable {
    let layout: LibraryNavigation.Layout
    /// What the split view's columns follow; a change re-applies the form.
    let state: NavigationSplitViewVisibility

    func makeUIView(context: Context) -> Anchor { Anchor() }

    func updateUIView(_ anchor: Anchor, context: Context) {
        anchor.layout = layout
        anchor.state = state
        anchor.apply()
        // After the split view's own update in the same pass.
        DispatchQueue.main.async { anchor.apply() }
    }

    final class Anchor: UIView {
        var layout = LibraryNavigation.Layout.sideBySide
        var state = NavigationSplitViewVisibility.all

        override func didMoveToWindow() {
            super.didMoveToWindow()
            apply()
        }

        override func layoutSubviews() {
            super.layoutSubviews()
            apply()
        }

        func apply() {
            guard let split = splitViewController else { return }
            let behavior: UISplitViewController.SplitBehavior = layout == .sideBySide ? .tile : .overlay
            if split.preferredSplitBehavior != behavior { split.preferredSplitBehavior = behavior }
            let gesture = layout != .collapsed
            if split.presentsWithGesture != gesture { split.presentsWithGesture = gesture }
            // Open wide the sidebar shows exactly when the binding says so:
            // the stack covered by anything pushed, it makes way (DESIGN.md,
            // owner 11 Dec). The style's own mode is overlay's, and told to
            // tile the split view could put the column back beside a pushed
            // page on the Duo, the binding still reading `.detailOnly`, so
            // nothing hid it again: two sidebars beside a member's Library,
            // yours beside a series. Only a mode out of step is written, on
            // the system's column animation, so nothing jumps.
            guard layout == .sideBySide else { return }
            // A column change that lands mid transition (the detail stack's
            // push or pop, the split view's own column slide, a fold) can be
            // dropped or laid back out when it ends, and nothing else asks
            // again: the anchor only lays out when the column's width moves.
            // So read again once the transition is over.
            let mode: UISplitViewController.DisplayMode = state == .detailOnly ? .secondaryOnly : .oneBesideSecondary
            if let (transition, isStacks) = Self.runningTransition(in: split) {
                guard !waitsForTransition else { return }
                waitsForTransition = true
                // Back to a Library page the sidebar comes with the pop, not
                // after it (owner, 11 Dec: it showed half a second late):
                // the column slides in alongside the stack's own transition.
                let alongside: ((UIViewControllerTransitionCoordinatorContext) -> Void)? =
                    isStacks && mode == .oneBesideSecondary ? { _ in Self.write(mode, to: split) } : nil
                transition.animate(alongsideTransition: alongside) { [weak self] _ in
                    self?.waitsForTransition = false
                    self?.apply()
                }
                return
            }
            guard split.preferredDisplayMode != mode || split.displayMode != mode else { return }
            UIView.animate(withDuration: 0.35, delay: 0, usingSpringWithDamping: 1, initialSpringVelocity: 0) {
                Self.write(mode, to: split)
            }
        }

        /// The mode shown, not only the one asked for: SwiftUI moves the
        /// column with `show`/`hide`, which can leave the preferred mode
        /// already equal while the column the viewer sees isn't.
        private static func write(_ mode: UISplitViewController.DisplayMode, to split: UISplitViewController) {
            if split.preferredDisplayMode != mode {
                split.preferredDisplayMode = mode
            } else if split.displayMode != mode {
                if mode == .secondaryOnly { split.hide(.primary) } else { split.show(.primary) }
            }
        }

        private var waitsForTransition = false

        /// The split view's own transition, or its detail stack's push or
        /// pop (`isStacks`).
        private static func runningTransition(in split: UISplitViewController) -> (UIViewControllerTransitionCoordinator, isStacks: Bool)? {
            if let transition = split.transitionCoordinator { return (transition, false) }
            var controllers = split.viewController(for: .secondary).map { [$0] } ?? []
            while let controller = controllers.popLast() {
                if let nav = controller as? UINavigationController, let transition = nav.transitionCoordinator { return (transition, true) }
                controllers.append(contentsOf: controller.children)
            }
            return nil
        }

        private var splitViewController: UISplitViewController? {
            var responder: UIResponder? = self
            while let next = responder?.next {
                if let controller = next as? UIViewController { return controller.splitViewController }
                responder = next
            }
            return nil
        }
    }
}
