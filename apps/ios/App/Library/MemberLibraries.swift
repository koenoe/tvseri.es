import Core
import SwiftUI

/// The members' Libraries on one tab's stack, bottom to top (`MemberRoute`):
/// a member's profile is the one Library (owner, 10 Dec), pushed as any
/// other page. Apple's split view can't be pushed onto a navigation stack
/// (`UISplitViewController`'s docs), so a member's Library lays the split
/// view's pieces out in a page (`MemberLibraryScreen`). This keeps which
/// levels of the path are theirs, so a reselected tab pops them and the tab
/// can tell whether one covers it.
@MainActor
@Observable
final class MemberLibraries {
    private(set) var entries: [MemberLibraryEntry] = []

    var isEmpty: Bool { entries.isEmpty }

    /// Pushes `username`'s Library on `path`; the one already on top stays.
    /// Signed out it opens at their year, the one page the web serves
    /// everyone, from its first frame.
    func open(
        _ username: String,
        at destination: LibraryDestination? = nil,
        signedIn: Bool,
        on path: Binding<NavigationPath>
    ) {
        let username = username.lowercased()
        guard !username.isEmpty, !isOnTop(username, count: path.wrappedValue.count) else { return }
        push(
            navigation: LibraryNavigation(selection: signedIn ? destination : LibraryDestination.first(signedIn: false)),
            presenter: ProfilePresenter(session: ProfileSession(username: username)),
            on: path
        )
    }

    /// Pushes a member's Library at its own place and host.
    func push(
        navigation: LibraryNavigation,
        presenter: ProfilePresenter,
        on path: Binding<NavigationPath>,
        animated: Bool = true,
        isPage: Bool = false
    ) {
        let entry = MemberLibraryEntry(navigation: navigation, presenter: presenter, depth: path.wrappedValue.count, isPage: isPage)
        entries.append(entry)
        Self.change(animated: animated) { path.wrappedValue.append(MemberRoute(entry: entry)) }
    }

    /// A pick in `entry`'s Library (a menu row, a landing head's link, the
    /// identity): where Back must find their landing first, a page other
    /// than the landing is its own level over it (owner, 11 Dec: closed,
    /// Watchlist › then Back left their Library for Search). Open wide with
    /// their sidebar beside the page, the sidebar is the navigation, as on
    /// yours: the pick switches in place and never slides the sidebar.
    /// One page level at most: on it another page switches in place and
    /// the landing pops back to it. Whether it took the pick.
    func route(_ destination: LibraryDestination, in entry: MemberLibraryEntry, on path: Binding<NavigationPath>) -> Bool {
        let navigation = entry.navigation
        if navigation.layout == .sideBySide, !navigation.panelHiddenWide { return false }
        if entry.isPage {
            guard destination == .overview, path.wrappedValue.count == entry.depth + 1 else { return false }
            path.wrappedValue.removeLast()
            return true
        }
        guard destination != .overview else { return false }
        if navigation.isClosedMenuOpen { navigation.setClosedMenu(false) }
        if navigation.isMenuOverPage { navigation.isMenuOverPage = false }
        // Above everything pushed on their landing: a pick reaches here
        // only from the landing's own level on top.
        guard path.wrappedValue.count == entry.depth + 1 else { return false }
        push(
            navigation: LibraryNavigation(selection: destination, panelHiddenWide: navigation.panelHiddenWide),
            presenter: entry.presenter,
            on: path,
            isPage: true
        )
        return true
    }

    /// The path changed (a Back, a swipe, a reselected tab): forgets the
    /// levels it no longer holds.
    func pathChanged(count: Int) {
        entries.removeAll { $0.depth >= count }
    }

    /// The levels from the first member up: what a reselected tab pops.
    var firstDepth: Int? { entries.first?.depth }

    private func isOnTop(_ username: String, count: Int) -> Bool {
        guard let top = entries.last, top.username == username else { return false }
        return count == top.depth + 1
    }

    private static func change(animated: Bool, _ body: () -> Void) {
        var transaction = Transaction()
        transaction.disablesAnimations = !animated
        withTransaction(transaction, body)
    }
}

/// How a row opens a member's Library on the stack it's in.
struct MemberNavigator {
    let members: MemberLibraries
    let path: Binding<NavigationPath>
    let signedIn: Bool

    func open(_ username: String, at destination: LibraryDestination? = nil) {
        members.open(username, at: destination, signedIn: signedIn, on: path)
    }
}

extension EnvironmentValues {
    /// The stack's member opener (`memberLibraries(_:path:)`); nil where no
    /// stack hosts them.
    @Entry var memberNavigator: MemberNavigator?
}

extension View {
    /// The tab's member Libraries on its stack, `path`: how its rows open one
    /// (`memberNavigator`) and which levels are theirs. Put it
    /// outside the stack, so every pushed page reads it too.
    func memberLibraries(_ members: MemberLibraries, path: Binding<NavigationPath>) -> some View {
        modifier(MemberLibrariesHost(members: members, path: path))
    }

    /// Makes a navigation stack push members' Libraries: put it on the
    /// stack's root, beside `seriesNavigation()` and inside
    /// `landingNavigation(path:)`, whose navigator it hands on.
    func memberNavigation() -> some View {
        modifier(MemberNavigation())
    }
}

/// A pushed page gets the stack's environment, not its root's: the member's
/// Library is handed the stack's navigator, as `seriesNavigation` hands it
/// to series and people, so its pages push on the same path.
private struct MemberNavigation: ViewModifier {
    @Environment(DiscoverNavigator.self) private var navigator: DiscoverNavigator?

    func body(content: Content) -> some View {
        content.navigationDestination(for: MemberRoute.self) { route in
            MemberLibraryScreen(route: route)
                .environment(navigator)
        }
    }
}

private struct MemberLibrariesHost: ViewModifier {
    let members: MemberLibraries
    let path: Binding<NavigationPath>

    @Environment(AppModel.self) private var model

    func body(content: Content) -> some View {
        content
            .environment(\.memberNavigator, MemberNavigator(members: members, path: path, signedIn: model.phase == .signedIn))
            .onChange(of: path.wrappedValue.count) { _, count in
                members.pathChanged(count: count)
            }
    }
}
