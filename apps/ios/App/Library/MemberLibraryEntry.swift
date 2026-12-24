import Core
import SwiftUI

/// A member's Library on the stack it was opened from (Home's, Discover's,
/// your Library's page), which pushes it as every other page: the system's
/// push, Back, edge swipe and tab reselect. One level in every pose, as yours
/// is one page with its menu. Its place and presentation host are its own, so
/// your Library's are never touched and a fold (which rebuilds the split view
/// the stack may sit in) keeps theirs.
@MainActor
final class MemberLibraryEntry: Hashable {
    let navigation: LibraryNavigation
    let presenter: ProfilePresenter
    /// Its index in the stack's path.
    let depth: Int
    /// A page of theirs pushed over their landing (`MemberLibraries.route`),
    /// not a Library of its own: Back from it finds the landing.
    let isPage: Bool

    init(navigation: LibraryNavigation, presenter: ProfilePresenter, depth: Int, isPage: Bool = false) {
        self.navigation = navigation
        self.presenter = presenter
        self.depth = depth
        self.isPage = isPage
    }

    var username: String { presenter.session.username }

    nonisolated static func == (lhs: MemberLibraryEntry, rhs: MemberLibraryEntry) -> Bool {
        lhs === rhs
    }

    nonisolated func hash(into hasher: inout Hasher) {
        hasher.combine(ObjectIdentifier(self))
    }
}
