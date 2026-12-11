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
/// Yours alone: a member's Library is pushed on the stack it was opened
/// from, and a split view can't be pushed (`MemberLibraryScreen` lays the
/// same menu and pages out by the same `LibraryNavigation` rules).
/// `isOwner` takes out what is yours alone (the Settings gear) for tests
/// that show a member's here; the pages read it as `libraryIsOwner`.
struct LibrarySplitView: View {
    @Bindable var navigation: LibraryNavigation
    let presenter: ProfilePresenter
    /// Yours, or a member's; known before any answer.
    var isOwner = true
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
        let facts = LibraryMenuFacts(counts: session.library?.counts)

        // The visibility follows the pose this body reads, so the split view
        // never sees a form from before a turn; its own writes are the
        // viewer's toggle or edge swipe held tall.
        // A member's Library pushed open wide has their own menu: yours goes
        // while it's there (read, never written: your place stays).
        let visibility = Binding(
            get: { memberCovers && layout == .sideBySide ? .detailOnly : navigation.visibility(in: layout) },
            set: { navigation.setVisibility($0, in: layout) }
        )

        Group {
            if collapsed {
                closedStack(session: session, facts: facts)
            } else {
                split(session: session, facts: facts, layout: layout, visibility: visibility)
            }
        }
        .libraryScope(
            navigation: navigation,
            presenter: presenter,
            isOwner: isOwner,
            layout: layout,
            openSeries: OpenSeriesRouteAction { navigation.push($0) }
        )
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
                        LibraryPanelButton.item
                        profileActions
                    }
                    .seriesNavigation()
                    .landingNavigation(path: $navigation.path)
                    .memberNavigation()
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
                    LibraryPanelButton.item
                    profileActions
                }
                .seriesNavigation()
                .landingNavigation(path: $navigation.path)
                .memberNavigation()
        }
        .environment(\.horizontalSizeClass, .compact)
    }

    private var profileActions: LibraryProfileActions {
        LibraryProfileActions(
            presenter: presenter,
            isOwner: isOwner,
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
