import Core
import SwiftUI

/// The Library as the system's split view, in the pose's form
/// (`LibraryNavigation.Layout`): open wide, the menu beside the chosen page
/// until the panel button puts it away for the page's full width; held tall, the page fills the screen and the menu slides
/// over it from the leading edge with the system's sidebar toggle, as Mail
/// on the Duo (owner, 9 Dec), never a split at the fold; closed, it
/// collapses the way iOS does, to the root list, pushing a page and coming
/// Back. The menu's toolbar sits on the sidebar column, so it stays above it.
struct LibrarySplitView: View {
    @Bindable var navigation: LibraryNavigation
    let presenter: ProfilePresenter
    @Environment(\.openSettings) private var openSettings

    @Environment(AppModel.self) private var model
    @Environment(\.pose) private var pose
    @Environment(\.legibilityWeight) private var legibility

    var body: some View {
        let session = presenter.session
        let layout = Self.layout(for: pose)
        let collapsed = layout == .collapsed
        let facts = LibraryMenuFacts(
            upNext: session.overview?.owner?.upNext?.items,
            counts: session.library?.counts
        )

        // The visibility follows the pose this body reads, so the split view
        // never sees a form from before a turn; its own writes are the
        // viewer's toggle or edge swipe held tall.
        let visibility = Binding(
            get: { navigation.visibility(in: layout) },
            set: { navigation.setVisibility($0, in: layout) }
        )

        NavigationSplitView(
            columnVisibility: visibility,
            preferredCompactColumn: $navigation.compactColumn
        ) {
            Group {
                if collapsed {
                    LibraryRootList(session: session, facts: facts)
                } else if navigation.sidebarShowsPanel(in: layout) {
                    LibrarySidebarPanel(session: session, destination: navigation.shown)
                } else {
                    LibraryMenu(session: session, facts: facts)
                }
            }
            .recordsSnapshotFrame("library-sidebar")
            .modifier(LibrarySidebarSurfaceIfShown(shown: !collapsed))
            // Each column is hosted on its own, so the tab's keyboard rule
            // stops at the split view: Search's keyboard comes up over the
            // sidebar, never into it (DESIGN.md; a row pinned at the menu's
            // foot rode it up 261 pt open wide).
            .ignoresSafeArea(.keyboard)
            .navigationTitle(Text(.tabLibrary))
            .toolbarTitleDisplayMode(.inline)
            .toolbar(removing: .title)
            .toolbar {
                // Open wide the page's bar holds Settings (below).
                if layout != .sideBySide {
                    ToolbarItem(placement: .topBarTrailing) { settingsButton }
                }
            }
            // Held tall, the menu covers about 60% of the page, as Mail's;
            // open wide it should fill the left display up to the fold, but
            // there the system keeps an iPhone's side-by-side sidebar at its
            // own 320 (10 Dec, `LibrarySidebarWidthTests`).
            .navigationSplitViewColumnWidth(min: sidebarWidth(layout), ideal: sidebarWidth(layout), max: sidebarWidth(layout))
            .modifier(LibrarySidebarToggle(shown: layout == .slideOver))
        } detail: {
            NavigationStack(path: $navigation.path) {
                LibraryDestinationView(destination: navigation.shown, session: session)
                    .id(navigation.shown)
                    // The detail column too: its own host, under the keyboard.
                    .ignoresSafeArea(.keyboard)
                    .environment(\.librarySidebarHostsPanel, navigation.sidebarShowsPanel(in: layout))
                    // Open wide the panel button and Settings sit on the
                    // page's bar whether the sidebar shows or not: the Duo
                    // moves a page's actions into its vertical bar but keeps
                    // a sidebar's above the sidebar, so on the sidebar they
                    // would jump sides when it hides (actions audit, 10 Dec;
                    // swiftui-pro resizability.md). The panel button leads.
                    .toolbar {
                        if layout == .sideBySide {
                            ToolbarItem(placement: .topBarLeading) { LibraryPanelButton() }
                            ToolbarItem(placement: .topBarTrailing) { settingsButton }
                        }
                    }
                    .seriesNavigation()
                    // A member from Circle, Search or a series' circle opens
                    // the one member page every tab pushes (the web's tabs,
                    // every link wired; 10 Dec audit), at its section.
                    .environment(MemberNavigator { navigation.push($0) })
                    .navigationDestination(for: MemberRoute.self) { route in
                        MemberProfileScreen(username: route.username, initialSection: route.initialSection)
                    }
            }
        }
        .modifier(LibrarySplitStyle(slideOver: layout == .slideOver))
        .environment(\.horizontalSizeClass, collapsed ? .compact : .regular)
        .onChange(of: layout, initial: true) { _, layout in navigation.adopt(layout) }
        .environment(navigation)
        .profilePresenter(presenter)
        .task(id: session.username) {
            guard !session.username.isEmpty else { return }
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

    private var settingsButton: some View {
        Button { openSettings() } label: {
            Label(.settings, glyph: .settings22, bold: legibility == .bold)
        }
    }

    private func sidebarWidth(_ layout: LibraryNavigation.Layout) -> CGFloat {
        layout == .slideOver ? 400 : LibrarySidebarSurface.wideColumn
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

/// Closed the column is the root list, a page of its own: no panel.
private struct LibrarySidebarSurfaceIfShown: ViewModifier {
    let shown: Bool

    func body(content: Content) -> some View {
        if shown {
            content.modifier(LibrarySidebarSurface())
        } else {
            content
        }
    }
}
