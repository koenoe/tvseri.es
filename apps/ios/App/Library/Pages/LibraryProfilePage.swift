import Core
import SwiftUI

/// Your profile as others see it: the header and your public parts
/// (favourites, recently watched, the year so far). Your lanes live on the
/// Library hub. Share sits in the toolbar.
struct LibraryProfilePage: View {
    let session: ProfileSession
    var onSelectSection: (YouSection) -> Void = { _ in }
    var onOpenLibrary: (ProfileLibrary.Shelf, ProfileLibrary.WithFilter?) -> Void = { _, _ in }
    var onOpenSettings: () -> Void = {}

    var body: some View {
        LibraryPageHost(session: session, section: .overview) {
            LibraryProfileBody(
                session: session,
                onSelectSection: onSelectSection,
                onOpenLibrary: onOpenLibrary,
                onOpenSettings: onOpenSettings
            )
        }
        .libraryNavigationTitle("Your profile")
        .profileShareToolbar(username: session.username)
    }
}
