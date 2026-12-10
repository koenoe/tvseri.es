import Core
import SwiftUI

/// A member's Library, pushed on the viewer's stack (Home, Discover, Search,
/// a series, your Library; `MemberRoute`): the one menu, pages and rules,
/// with the member as the owner shown. The system's push brings it and its
/// Back, edge swipe and reselected tab take it away, back
/// to the place it was opened from, which the stack keeps as it was. Its
/// place and host are the entry's own, so it never touches your Library's.
/// Signed out it is the member's year alone, the one profile page the web
/// serves everyone.
///
/// Closed it's a collapsed split view: their root list, a row pushing the
/// page (`.page`). Held tall and open wide it's one level: the page with
/// their menu sliding over it or beside it (`MemberLibraryColumns`).
struct MemberLibraryScreen: View {
    let route: MemberRoute

    @Environment(AppModel.self) private var model
    @Environment(\.pose) private var pose
    @Environment(\.memberNavigator) private var navigator
    @Environment(\.openSettings) private var openSettings
    @Environment(\.legibilityWeight) private var legibility

    var body: some View {
        #if DEBUG
        let _ = LayoutProbe.hit(.memberBody)
        #endif
        let entry = route.entry
        let navigation = entry.navigation
        let session = entry.presenter.session
        let layout = LibrarySplitView.layout(for: pose)
        let isRoot = route == .library(entry)
        // Your own handle from a member's list ("It's you") is still yours.
        let isOwner = session.isOwnProfile(model: model)
        let actions = LibraryProfileActions(
            username: session.username,
            isOwner: isOwner,
            model: model,
            bold: legibility == .bold,
            openSettings: openSettings
        )
        let facts = LibraryMenuFacts(
            upNext: isOwner ? session.overview?.owner?.upNext?.items : nil,
            counts: session.library?.counts
        )

        Group {
            if layout != .collapsed {
                MemberLibraryColumns(navigation: navigation, session: session, facts: facts, layout: layout, actions: actions)
            } else if isRoot {
                LibraryRootList(session: session, facts: facts)
                    .recordsSnapshotFrame("library-sidebar")
                    .toolbar { actions }
            } else {
                LibraryDestinationView(destination: navigation.shown, session: session)
                    .id(navigation.shown)
            }
        }
        // Their handle names the level: VoiceOver, and the Back of a page
        // pushed over it. A page draws its own over this.
        .navigationTitle(Text(verbatim: "@\(session.username)"))
        .toolbarTitleDisplayMode(.inline)
        .toolbar(removing: .title)
        .libraryScope(
            navigation: navigation,
            presenter: entry.presenter,
            isOwner: isOwner,
            layout: layout,
            loads: isRoot,
            // Closed, the level in sight: their page once it's over the list.
            hostsOverlays: !isRoot || !entry.pageOnStack
        )
        .modifier(MemberRootRules(entry: entry, layout: layout, isRoot: isRoot, navigator: navigator))
    }
}

/// What only their root level does: closed, a row's choice pushes the page;
/// signed out, their year alone.
private struct MemberRootRules: ViewModifier {
    let entry: MemberLibraryEntry
    let layout: LibraryNavigation.Layout
    let isRoot: Bool
    let navigator: MemberNavigator?

    @Environment(AppModel.self) private var model

    func body(content: Content) -> some View {
        let signedIn = model.phase == .signedIn
        content
            .onChange(of: entry.navigation.compactColumn, initial: true) { old, column in
                guard isRoot, layout == .collapsed, column == .detail else { return }
                // A row picked closed: their page over the root list (opened
                // at a page, `push` brought it already).
                navigator?.pushPage(of: entry, animated: old == column ? false : true)
            }
            .onChange(of: signedIn, initial: true) { _, signedIn in
                guard isRoot, !signedIn else { return }
                entry.navigation.select(LibraryDestination.first(signedIn: false))
            }
    }
}

#if DEBUG
/// A member's Library pushed on a stack of its own, at `navigation`'s page:
/// for tests and previews, which show it alone in a window.
struct MemberLibrary: View {
    let session: ProfileSession
    var navigation = LibraryNavigation()

    @State private var members = MemberLibraries()
    @State private var path = NavigationPath()
    @Environment(\.pose) private var pose

    var body: some View {
        NavigationStack(path: $path) {
            Color(.ground)
                .ignoresSafeArea()
                .memberNavigation()
        }
        .memberLibraries(members, path: $path)
        .onAppear {
            guard members.isEmpty else { return }
            // Its pose first, which the host's own read may not have yet.
            members.adopt(LibrarySplitView.layout(for: pose), on: $path)
            members.push(
                navigation: navigation,
                presenter: ProfilePresenter(session: session),
                on: $path,
                animated: false
            )
        }
    }
}
#endif
