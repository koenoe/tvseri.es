import Core
import SwiftUI

/// The Library as the system's split view, in the pose's form
/// (`LibraryNavigation.Layout`): open wide, the menu beside the chosen page
/// until the panel button puts it away for the page's full width; held tall, the page fills the screen and the menu slides
/// over it from the leading edge with the system's sidebar toggle, as Mail
/// on the Duo (owner, 9 Dec), never a split at the fold; closed, it
/// collapses the way iOS does, to the root list, pushing a page and coming
/// Back. The menu's toolbar sits on the sidebar column, so it stays above it.
///
/// Yours alone: a member's Library is pushed on the stack it was opened
/// from, and a split view can't be pushed (`MemberLibraryScreen` lays the
/// same menu and pages out by the same `LibraryNavigation` rules).
/// `isOwner` takes out what is yours alone (Edit, Settings, the menu's Up
/// next) for tests that show a member's here; the pages read it as
/// `libraryIsOwner`.
struct LibrarySplitView: View {
    @Bindable var navigation: LibraryNavigation
    let presenter: ProfilePresenter
    /// Yours, or a member's; known before any answer.
    var isOwner = true
    @Environment(\.openSettings) private var openSettings
    /// A member's Library pushed on the detail column's stack.
    @Environment(\.memberLibraryCovers) private var memberCovers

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
        // The visibility follows the pose this body reads, so the split view
        // never sees a form from before a turn; its own writes are the
        // viewer's toggle or edge swipe held tall.
        // A member's Library pushed open wide has their own menu: yours goes
        // while it's there (read, never written: your place stays).
        let visibility = Binding(
            get: { memberCovers && layout == .sideBySide ? .detailOnly : navigation.visibility(in: layout) },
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
            // A member's Library is named by their handle (VoiceOver, Back).
            .navigationTitle(isOwner ? Text(.tabLibrary) : Text(verbatim: "@\(session.username)"))
            .toolbarTitleDisplayMode(.inline)
            .toolbar(removing: .title)
            .toolbar {
                // Open wide the page's bar holds them (below).
                if layout != .sideBySide { profileActions }
            }
            // Held tall, the menu covers about 60% of the page, as Mail's.
            // Open wide the system keeps an iPhone's side-by-side sidebar
            // at its own 320 whatever is asked (owner, 10 Dec: kept), so
            // nothing assumes a wide width (`LibrarySidebarWidthTests`).
            .navigationSplitViewColumnWidth(LibrarySidebarSurface.slideOverColumn)
            .modifier(LibrarySidebarToggle(shown: layout == .slideOver && !memberCovers))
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
                            profileActions
                        }
                    }
                    .seriesNavigation()
                    .landingNavigation(path: $navigation.path)
                    .memberNavigation()
            }
        }
        .modifier(LibrarySplitStyle(slideOver: layout == .slideOver))
        .environment(\.horizontalSizeClass, collapsed ? .compact : .regular)
        .libraryScope(navigation: navigation, presenter: presenter, isOwner: isOwner, layout: layout)
    }

    private var profileActions: LibraryProfileActions {
        LibraryProfileActions(
            username: presenter.session.username,
            isOwner: isOwner,
            model: model,
            bold: legibility == .bold,
            openSettings: openSettings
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
