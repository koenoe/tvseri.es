import Core
import SwiftUI

/// The Library as the system's split view, in the pose's form
/// (`LibraryNavigation.Layout`): open wide, the menu beside the chosen page
/// until the menu button puts it away for the page's full width; held tall, the page fills the screen and the menu slides
/// over it from the leading edge with the system's sidebar toggle, as Mail
/// on the Duo (owner, 9 Dec), never a split at the fold; closed, the same:
/// the page fills the screen, the landing first, and the menu slides in from
/// its leading Library button (owner, 10 Dec: no root list repeating
/// the landing's Up next), so closed is a stack, not a collapsed split view.
///
/// One split view for every Library: yours (the tab's root) and a member's
/// (`MemberLibrary`, over the viewer's context), the same menu, pages and
/// rules; `isOwner` takes out what is yours alone (the Settings gear)
/// and the pages read it as `libraryIsOwner`.
struct LibrarySplitView: View {
    @Bindable var navigation: LibraryNavigation
    let presenter: ProfilePresenter
    /// Yours, or a member's; known before any answer.
    var isOwner = true
    /// A member's Library: Back to where it was opened from. It sits at the
    /// root of the window, so the system draws none (`MemberLibraries`).
    var onBack: (() -> Void)?

    @Environment(AppModel.self) private var model
    @Environment(\.pose) private var pose
    @Environment(\.legibilityWeight) private var legibility

    var body: some View {
        #if DEBUG
        let _ = LayoutProbe.hit(.splitBody)
        #endif
        let session = presenter.session
        let layout = Self.layout(for: pose)
        let collapsed = layout == .collapsed
        let facts = LibraryMenuFacts(counts: session.library?.counts)
        let signedIn = model.phase == .signedIn

        // The visibility follows the pose this body reads, so the split view
        // never sees a form from before a turn; its own writes are the
        // viewer's toggle or edge swipe held tall.
        let visibility = Binding(
            get: { navigation.visibility(in: layout) },
            set: { navigation.setVisibility($0, in: layout) }
        )

        Group {
            if collapsed {
                closedStack(session: session, facts: facts)
            } else {
                split(session: session, facts: facts, layout: layout, visibility: visibility)
            }
        }
        .environment(\.libraryIsOwner, isOwner)
        .onChange(of: layout, initial: true) { _, layout in navigation.adopt(layout) }
        .environment(navigation)
        .profilePresenter(presenter)
        // Outside the presenter, so its overlays (a calendar day's popover,
        // card and sheet) push on the page's stack too.
        .environment(\.openSeriesRoute, OpenSeriesRouteAction { navigation.push($0) })
        .task(id: "\(session.username)/\(signedIn)") {
            // Signed out a member's Library is their year alone (the web
            // serves only Stats signed out): nothing else is read.
            guard !session.username.isEmpty, signedIn else { return }
            session.hydrateCached(model: model)
            async let overview: Void = session.loadOverview(model: model)
            // Every shelf's count rides on any shelf's answer: the menu's
            // counts come with the first.
            if session.library == nil {
                await session.loadLibrary(model: model, shelf: .watching)
            }
            await overview
        }
        // A mark moves its series between lanes from the store; a bulk write
        // places none, so the hub reads again.
        .onChange(of: model.profileStore.bulkGeneration) { _, _ in
            Task { await session.loadOverview(model: model, force: true) }
        }
    }

    /// Held tall and open wide: the split view, the menu in the sidebar on
    /// every page (owner, 10 Dec: the sidebar is navigation only; a page's
    /// options are a sheet from its toolbar).
    private func split(
        session: ProfileSession,
        facts: LibraryMenuFacts,
        layout: LibraryNavigation.Layout,
        visibility: Binding<NavigationSplitViewVisibility>
    ) -> some View {
        NavigationSplitView(columnVisibility: visibility) {
            LibraryMenu(session: session, facts: facts)
            .recordsSnapshotFrame("library-sidebar")
            .modifier(LibrarySidebarSurface())
            // Each column is hosted on its own, so the tab's keyboard rule
            // stops at the split view: Search's keyboard comes up over the
            // sidebar, never into it (DESIGN.md; a row pinned at the menu's
            // foot rode it up 261 pt open wide).
            .ignoresSafeArea(.keyboard)
            // A member's Library is named by their handle (VoiceOver, Back).
            .navigationTitle(isOwner ? Text(.tabLibrary) : Text(verbatim: "@\(session.username)"))
            .toolbarTitleDisplayMode(.inline)
            .toolbar(removing: .title)
            // The menu button is the app's own, on the page's bar.
            .toolbar(removing: .sidebarToggle)
            // Held tall, the menu covers about 60% of the page, as Mail's;
            // open wide it is the system's 320 beside the page (owner,
            // 10 Dec: kept; `LibrarySidebarWidthTests`). A constant per
            // pose, never a measurement. Outside the toggle's removal:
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
                    // A page's bar holds only the page's own actions (owner,
                    // 10 Dec): Settings is the gear by the menu's identity,
                    // Follow the landing's. The menu button leads.
                    .toolbar {
                        backButton
                        LibraryPanelButton.item
                        profileActions
                    }
                    .seriesNavigation()
                    .landingNavigation(path: $navigation.path)
            }
        }
        .modifier(LibrarySplitStyle(slideOver: layout == .slideOver))
        .environment(\.horizontalSizeClass, .regular)
    }

    /// Closed: the shown page (the landing first) in a stack, the menu sliding
    /// in over it from the leading Library button, as held tall.
    private func closedStack(session: ProfileSession, facts: LibraryMenuFacts) -> some View {
        let menuOpen = Binding(
            get: { navigation.isClosedMenuOpen },
            set: { navigation.setClosedMenu($0) }
        )
        return NavigationStack(path: $navigation.path) {
            LibraryDestinationView(destination: navigation.shown, session: session)
                .id(navigation.shown)
                .ignoresSafeArea(.keyboard)
                .librarySidePanel(isOpen: menuOpen) {
                    LibraryMenu(session: session, facts: facts)
                }
                .toolbar {
                    backButton
                    LibraryPanelButton.item
                    profileActions
                }
                .seriesNavigation()
                .landingNavigation(path: $navigation.path)
        }
        .environment(\.horizontalSizeClass, .compact)
    }

    /// A member's Library's way back (the split view at the window root
    /// draws none): `.navigation`, so the Duo sorts it as Back, ahead of the
    /// menu button. Mounted always, hidden on yours (ACTION-AUDIT LB7, LB10).
    private var backButton: some ToolbarContent {
        ToolbarItem(placement: .navigation) {
            Button { onBack?() } label: {
                Label("Back", glyph: .chevronLeft16, bold: legibility == .bold)
            }
            .accessibilityIdentifier("member-library-back")
        }
        .hidden(onBack == nil)
    }

    private var profileActions: LibraryProfileActions {
        LibraryProfileActions(follow: memberFollow, isShown: navigation.shown == .overview, bold: legibility == .bold)
    }

    /// A member's Follow, signed in (the profile header's until 10 Dec).
    private var memberFollow: LibraryProfileActions.Follow? {
        let session = presenter.session
        guard !isOwner, model.phase == .signedIn, !session.username.isEmpty else { return nil }
        let state: LibraryProfileActions.Follow.State = if let identity = session.identity {
            identity.following.map { .following($0) } ?? .unavailable
        } else {
            .loading
        }
        let toast = presenter.toast
        return LibraryProfileActions.Follow(state: state, busy: session.isTogglingFollow) { [model] in
            Task { await session.pressFollow(model: model, toast: toast) }
        }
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
