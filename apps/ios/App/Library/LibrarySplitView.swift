import Core
import SwiftUI

/// The Library as the system's split view, in the pose's form
/// (`LibraryNavigation.Layout`): open wide, the menu always beside the
/// chosen page; held tall, the page fills the screen and the menu slides
/// over it from the leading edge with the system's sidebar toggle, as Mail
/// on the Duo (owner, 9 Dec), never a split at the fold; closed, it
/// collapses the way iOS does, to the root list, pushing a page and coming
/// Back. The menu's toolbar sits on the sidebar column, so it stays above it.
struct LibrarySplitView: View {
    @Bindable var navigation: LibraryNavigation
    let presenter: ProfilePresenter
    var onOpenSettings: () -> Void = {}

    @Environment(AppModel.self) private var model
    @Environment(\.pose) private var pose
    @Environment(\.legibilityWeight) private var legibility

    var body: some View {
        let session = presenter.session
        let layout = Self.layout(for: pose)
        let collapsed = layout == .collapsed
        let facts = LibraryMenuFacts(
            upNext: session.overview?.owner?.upNext?.items,
            counts: session.library?.counts,
            username: session.overview?.identity.username ?? session.username
        )

        NavigationSplitView(
            columnVisibility: $navigation.columnVisibility,
            preferredCompactColumn: $navigation.compactColumn
        ) {
            Group {
                if collapsed {
                    LibraryRootList(session: session, facts: facts)
                } else if navigation.sidebarShowsPanel {
                    LibrarySidebarPanel(session: session, destination: navigation.shown)
                } else {
                    LibraryMenu(facts: facts)
                }
            }
            .modifier(LibrarySidebarSurfaceIfShown(shown: !collapsed))
            .navigationTitle(Text(.tabLibrary))
            .toolbarTitleDisplayMode(.inline)
            .toolbar(removing: .title)
            .toolbar {
                ToolbarItem(placement: .topBarTrailing) {
                    Button(action: onOpenSettings) {
                        Label(.settings, glyph: .settings22, bold: legibility == .bold)
                    }
                }
            }
            // Held tall, the menu covers about 60% of the page, as Mail's;
            // open wide it fills the left display up to the fold. The
            // balanced style ignores a single width, so it gets all three.
            .navigationSplitViewColumnWidth(min: sidebarWidth(layout), ideal: sidebarWidth(layout), max: sidebarWidth(layout))
            .modifier(LibrarySidebarToggle(shown: layout == .slideOver))
        } detail: {
            NavigationStack(path: $navigation.path) {
                LibraryDestinationView(destination: navigation.shown, session: session)
                    .id(navigation.shown)
                    .environment(\.librarySidebarHostsPanel, navigation.sidebarHostsPanels)
                    .seriesNavigation()
                    // A member from Circle, Search or a series' circle opens
                    // as the Library's member page (`.member`), never the
                    // old profile shell.
                    .environment(MemberNavigator { navigation.push($0) })
                    .navigationDestination(for: MemberRoute.self) { route in
                        LibraryDestinationView(destination: .member(route.username), session: session)
                    }
            }
        }
        .modifier(LibrarySplitStyle(slideOver: layout == .slideOver))
        .environment(\.horizontalSizeClass, collapsed ? .compact : .regular)
        .onAppear { navigation.adopt(layout) }
        // Again once the split view has laid out (and on each turn): its
        // first layouts can write their own visibility back, the menu held
        // tall over the page, a beat after it appears. Holding the pose's
        // form through that beat keeps the page in front.
        .task(id: layout) {
            navigation.adopt(layout)
            for beat in [150, 350] {
                try? await Task.sleep(for: .milliseconds(beat))
                guard !Task.isCancelled else { return }
                navigation.adopt(layout)
            }
        }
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

    private func sidebarWidth(_ layout: LibraryNavigation.Layout) -> CGFloat {
        layout == .slideOver ? 400 : 431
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

/// Open wide the menu never hides, so the system's toggle goes; held tall
/// it's how the menu slides in.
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
