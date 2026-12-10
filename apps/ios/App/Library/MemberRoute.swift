import Core
import SwiftUI

/// A member's Library, pushed on the stack it was opened from (Home's,
/// Discover's, your Library's page): the system's push, Back, edge swipe
/// and tab reselect, as every other page. Its place and
/// presentation host are the entry's own, so your Library's are never
/// touched and a fold (which rebuilds the split view the stack may sit in)
/// keeps theirs.
///
/// Closed it is two levels, as a collapsed split view: their root list, and
/// the page a row pushes. Held tall and open wide it is one: the page with
/// their menu sliding over it or beside it (`MemberLibraryColumns`).
enum MemberRoute: Hashable {
    /// Their Library: the root list closed, the page and menu otherwise.
    case library(MemberLibraryEntry)
    /// Closed only: the page a root-list row pushed.
    case page(MemberLibraryEntry)

    var entry: MemberLibraryEntry {
        switch self {
        case let .library(entry), let .page(entry): entry
        }
    }
}

/// One member's Library on a stack: where they are in it and its host.
@MainActor
@Observable
final class MemberLibraryEntry: Hashable {
    let id = UUID()
    let navigation: LibraryNavigation
    let presenter: ProfilePresenter
    /// The index of `.library(self)` in the stack's path.
    let depth: Int
    /// Closed, whether `.page(self)` is pushed on `.library(self)`.
    var pageOnStack = false

    init(navigation: LibraryNavigation, presenter: ProfilePresenter, depth: Int) {
        self.navigation = navigation
        self.presenter = presenter
        self.depth = depth
    }

    var username: String { presenter.session.username }

    nonisolated static func == (lhs: MemberLibraryEntry, rhs: MemberLibraryEntry) -> Bool {
        lhs.id == rhs.id
    }

    nonisolated func hash(into hasher: inout Hasher) {
        hasher.combine(id)
    }
}
