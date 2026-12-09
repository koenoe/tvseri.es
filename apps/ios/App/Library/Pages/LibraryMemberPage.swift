import Core
import SwiftUI

/// A member's page, pushed from Circle: Follow in the header (as on the web),
/// your match card, New to you and what they're watching now. It keeps its
/// own session, so going back and forth reads nothing twice.
struct LibraryMemberPage: View {
    var onSelectSection: (YouSection) -> Void = { _ in }
    var onOpenLibrary: (ProfileLibrary.Shelf, ProfileLibrary.WithFilter?) -> Void = { _, _ in }

    @State private var session: ProfileSession
    /// A member's page hosts its own overlays, on their session.
    @State private var presenter: ProfilePresenter

    init(
        username: String,
        onSelectSection: @escaping (YouSection) -> Void = { _ in },
        onOpenLibrary: @escaping (ProfileLibrary.Shelf, ProfileLibrary.WithFilter?) -> Void = { _, _ in }
    ) {
        let session = ProfileSession(username: username)
        self._session = State(initialValue: session)
        self._presenter = State(initialValue: ProfilePresenter(session: session))
        self.onSelectSection = onSelectSection
        self.onOpenLibrary = onOpenLibrary
    }

    var body: some View {
        LibraryPageHost(session: session, section: .overview) {
            LibraryProfileBody(
                session: session,
                onSelectSection: onSelectSection,
                onOpenLibrary: onOpenLibrary
            )
        }
        .profilePresenter(presenter)
        .libraryNavigationTitle("@\(session.username)")
        .profileShareToolbar(username: session.username)
    }
}
