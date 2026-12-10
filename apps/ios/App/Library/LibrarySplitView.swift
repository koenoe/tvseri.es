import Core
import SwiftUI

/// The Library as the system's split view, in the pose's form
/// (`LibraryNavigation.Layout`): open wide, the menu beside the chosen page
/// until the panel button puts it away for the page's full width; held tall, the page fills the screen and the menu slides
/// over it from the leading edge with the system's sidebar toggle, as Mail
/// on the Duo (owner, 9 Dec), never a split at the fold; closed, the same:
/// the page fills the screen, Overview first, and the menu slides in from
/// its leading Library button (owner, 10 Dec: no root list repeating
/// Overview's Up next), so closed is a stack, not a collapsed split view.
///
/// One split view for every Library: yours (the tab's root) and a member's
/// (`MemberLibrary`, over the viewer's context), the same menu, pages and
/// rules; `isOwner` takes out what is yours alone (Edit, Settings, the
/// menu's Up next) and the pages read it as `libraryIsOwner`.
struct LibrarySplitView: View {
    @Bindable var navigation: LibraryNavigation
    let presenter: ProfilePresenter
    /// Yours, or a member's; known before any answer.
    var isOwner = true
    /// A member's Library: Back to where it was opened from. It sits at the
    /// root of the window, so the system draws none (`MemberLibraries`).
    var onBack: (() -> Void)?
    @Environment(\.openSettings) private var openSettings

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
        // A member's overview has no Up next: their rows carry counts only.
        let facts = LibraryMenuFacts(
            upNext: isOwner ? session.overview?.owner?.upNext?.items : nil,
            counts: session.library?.counts
        )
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

    /// Held tall and open wide: the split view, the menu or a page's panel
    /// in the sidebar.
    private func split(
        session: ProfileSession,
        facts: LibraryMenuFacts,
        layout: LibraryNavigation.Layout,
        visibility: Binding<NavigationSplitViewVisibility>
    ) -> some View {
        NavigationSplitView(columnVisibility: visibility) {
            Group {
                if navigation.sidebarShowsPanel(in: layout) {
                    LibrarySidebarPanel(session: session, destination: navigation.shown)
                } else {
                    LibraryMenu(session: session, facts: facts)
                }
            }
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
            .toolbar {
                // Open wide the page's bar holds them (below).
                if layout != .sideBySide { profileActions }
            }
            // Open wide the sidebar's bar holds nothing (the page's bar has
            // the panel button and the actions), yet kept its height: the
            // card started ~50 pt below the page's first heading (owner,
            // 10 Dec). Without it the two tops line up.
            .toolbar(layout == .sideBySide ? .hidden : .automatic, for: .navigationBar)
            // Held tall, the menu covers about 60% of the page, as Mail's.
            // Open wide the system keeps an iPhone's side-by-side sidebar
            // at its own 320 whatever is asked (owner, 10 Dec: kept), so
            // nothing assumes a wide width (`LibrarySidebarWidthTests`).
            .navigationSplitViewColumnWidth(LibrarySidebarSurface.slideOverColumn)
            .modifier(LibrarySidebarToggle(shown: layout == .slideOver))
        } detail: {
            NavigationStack(path: $navigation.path) {
                LibraryDestinationView(destination: navigation.shown, session: session)
                    .id(navigation.shown)
                    // The detail column too: its own host, under the keyboard.
                    .ignoresSafeArea(.keyboard)
                    .environment(\.librarySidebarHostsPanel, navigation.sidebarShowsPanel(in: layout))
                    .environment(\.librarySidebarBeside, layout == .sideBySide && navigation.visibility(in: layout) != .detailOnly)
                    // Open wide the panel button and Settings sit on the
                    // page's bar whether the sidebar shows or not: the Duo
                    // moves a page's actions into its vertical bar but keeps
                    // a sidebar's above the sidebar, so on the sidebar they
                    // would jump sides when it hides (actions audit, 10 Dec;
                    // swiftui-pro resizability.md). The panel button leads.
                    .toolbar {
                        backButton
                        if layout == .sideBySide {
                            ToolbarItem(placement: .topBarLeading) { LibraryPanelButton() }
                            profileActions
                        }
                    }
                    .seriesNavigation()
                    .landingNavigation(path: $navigation.path)
            }
        }
        .modifier(LibrarySplitStyle(slideOver: layout == .slideOver))
        .environment(\.horizontalSizeClass, .regular)
    }

    /// Closed: the shown page (Overview first) in a stack, the menu sliding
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
                .environment(\.librarySidebarHostsPanel, false)
                .librarySidePanel("Library menu", glyph: .panelLeft22, isOpen: menuOpen, scrolls: false) {
                    LibraryMenu(session: session, facts: facts)
                }
                .toolbar {
                    backButton
                    profileActions
                }
                .seriesNavigation()
                .landingNavigation(path: $navigation.path)
        }
        .environment(\.horizontalSizeClass, .compact)
    }

    @ToolbarContentBuilder
    private var backButton: some ToolbarContent {
        if let onBack {
            ToolbarItem(placement: .topBarLeading) {
                Button(action: onBack) {
                    Label("Back", glyph: .chevronLeft16, bold: legibility == .bold)
                }
                .accessibilityIdentifier("member-library-back")
            }
        }
    }

    private var profileActions: LibraryProfileActions {
        let session = presenter.session
        let username = session.username
        return LibraryProfileActions(
            isOwner: isOwner,
            shareURL: username.isEmpty ? nil : model.profileURL(username: username),
            username: username,
            follow: memberFollow,
            bold: legibility == .bold,
            openSettings: openSettings
        )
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

/// Open wide only the app's own panel button moves the sidebar
/// (`LibraryPanelButton`), so the system's toggle goes; held tall it's how
/// the menu slides in.
private struct LibrarySidebarToggle: ViewModifier {
    let shown: Bool

    func body(content: Content) -> some View {
        if shown {
            content
        } else {
            content.toolbar(removing: .sidebarToggle)
        }
    }
}
