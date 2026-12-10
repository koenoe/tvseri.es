import Core
import SwiftUI

/// The members' Libraries on one tab's stack, bottom to top (`MemberRoute`):
/// a member's profile is the one Library (owner, 10 Dec), pushed as any
/// other page. Apple's split view can't be pushed onto a navigation stack
/// (`UISplitViewController`'s docs; 10 Dec on the simulator it drew blank
/// closed and lost its bar), so a member's Library is the split view's
/// pieces in a page, and closed it collapses the way a split view does:
/// their root list, a row pushing the page. This keeps which levels of the
/// path are theirs, so the fold can move a page between the two forms and
/// the tab can tell whether one covers it.
@MainActor
@Observable
final class MemberLibraries {
    private(set) var entries: [MemberLibraryEntry] = []
    /// The stack's form, from its pose (`adopt`): a push lands in it.
    private var layout = LibraryNavigation.Layout.collapsed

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

    /// Pushes a member's Library at its own place and host. Closed and
    /// opened at a page, the page comes with it in the same push, as a
    /// collapsed split view shows it: a second push while the first lands
    /// is dropped (10 Dec, the parity suites drew no page closed).
    func push(
        navigation: LibraryNavigation,
        presenter: ProfilePresenter,
        on path: Binding<NavigationPath>,
        animated: Bool = true
    ) {
        let entry = MemberLibraryEntry(navigation: navigation, presenter: presenter, depth: path.wrappedValue.count)
        entry.pageOnStack = layout == .collapsed && navigation.compactColumn == .detail
        entries.append(entry)
        Self.change(animated: animated) {
            path.wrappedValue.append(MemberRoute.library(entry))
            if entry.pageOnStack { path.wrappedValue.append(MemberRoute.page(entry)) }
        }
    }

    /// Closed, a row of their root list: their page pushed over it.
    func pushPage(of entry: MemberLibraryEntry, on path: Binding<NavigationPath>, animated: Bool = true) {
        guard !entry.pageOnStack, path.wrappedValue.count == entry.depth + 1 else { return }
        entry.pageOnStack = true
        Self.change(animated: animated) { path.wrappedValue.append(MemberRoute.page(entry)) }
    }

    /// The path changed (a Back, a swipe, a reselected tab): forgets the
    /// levels it no longer holds. A page popped leaves its member at the root
    /// list, as a collapsed split view's Back does.
    func pathChanged(count: Int) {
        entries.removeAll { $0.depth >= count }
        for entry in entries where entry.pageOnStack && count <= entry.depth + 1 {
            entry.pageOnStack = false
            entry.navigation.compactColumn = .sidebar
        }
    }

    /// The window changed pose: the member on top of the stack takes the
    /// pose's form, as a split view collapses and expands. Closed, the page
    /// they were on comes over their root list; held tall or open wide, it
    /// goes back into their Library beside their menu. Without animation, as
    /// the split view's own.
    func adopt(_ layout: LibraryNavigation.Layout, on path: Binding<NavigationPath>) {
        self.layout = layout
        let count = path.wrappedValue.count
        guard let top = entries.last else { return }
        if layout == .collapsed {
            if top.navigation.compactColumn == .detail {
                pushPage(of: top, on: path, animated: false)
            }
        } else if top.pageOnStack, count == top.depth + 2 {
            top.pageOnStack = false
            Self.change(animated: false) { path.wrappedValue.removeLast() }
        }
    }

    /// The levels from the first member up: what a reselected tab pops.
    var firstDepth: Int? { entries.first?.depth }

    private func isOnTop(_ username: String, count: Int) -> Bool {
        guard let top = entries.last, top.username == username else { return false }
        return count == top.depth + (top.pageOnStack ? 2 : 1)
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

    func pushPage(of entry: MemberLibraryEntry, animated: Bool = true) {
        members.pushPage(of: entry, on: path, animated: animated)
    }
}

extension EnvironmentValues {
    /// The stack's member opener (`memberLibraries(_:path:)`); nil where no
    /// stack hosts them.
    @Entry var memberNavigator: MemberNavigator?
    /// True while a member's Library is on the tab's stack.
    @Entry var memberLibraryCovers = false
}

extension View {
    /// The tab's member Libraries on its stack, `path`: how its rows open one
    /// (`memberNavigator`), and their forms following the pose. Put it
    /// outside the stack, so every pushed page reads it too.
    func memberLibraries(_ members: MemberLibraries, path: Binding<NavigationPath>) -> some View {
        modifier(MemberLibrariesHost(members: members, path: path))
    }

    /// Makes a navigation stack push members' Libraries: put it on the
    /// stack's root, beside `seriesNavigation()`.
    func memberNavigation() -> some View {
        navigationDestination(for: MemberRoute.self) { route in
            MemberLibraryScreen(route: route)
        }
    }
}

private struct MemberLibrariesHost: ViewModifier {
    let members: MemberLibraries
    let path: Binding<NavigationPath>

    @Environment(\.pose) private var pose
    @Environment(AppModel.self) private var model

    func body(content: Content) -> some View {
        content
            .environment(\.memberNavigator, MemberNavigator(members: members, path: path, signedIn: model.phase == .signedIn))
            .environment(\.memberLibraryCovers, !members.isEmpty)
            .onChange(of: path.wrappedValue.count) { _, count in
                members.pathChanged(count: count)
            }
            .onChange(of: LibrarySplitView.layout(for: pose), initial: true) { _, layout in
                members.adopt(layout, on: path)
            }
    }
}
