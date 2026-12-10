import Core
import SwiftUI

/// A member's Library, over the viewer's context (Home, Discover, Search, a
/// series, your Library; `MemberLibraries`): the one split view, menu and
/// pages, with the member as the owner shown. Its place and presentation
/// host are its own, so it never touches your Library's, and Back returns
/// where it came from. Signed out it is the member's year alone, the one
/// profile page the web serves everyone.
struct MemberLibrary: View {
    let navigation: LibraryNavigation
    let presenter: ProfilePresenter
    var onBack: (() -> Void)?

    @Environment(AppModel.self) private var model

    var body: some View {
        let signedIn = model.phase == .signedIn
        Group {
            if presenter.session.memberGone {
                // No such member (an unknown handle, or an account deleted
                // since): the web's 404 page, with Back to where it opened.
                PageFailureView(failure: .notFound, retry: {}, onGoBack: onBack)
                    .recordsSnapshotFrame("member-library-not-found")
            } else {
                LibrarySplitView(
                    navigation: navigation,
                    presenter: presenter,
                    // Your own handle from a member's list ("It's you") is still yours.
                    isOwner: presenter.session.isOwnProfile(model: model),
                    onBack: onBack
                )
            }
        }
        .onChange(of: signedIn, initial: true) { _, signedIn in
            if !signedIn { navigation.select(LibraryDestination.first(signedIn: false)) }
        }
    }
}

extension MemberLibrary {
    /// A test's own session and place, to read the Library's state or show
    /// it at a page.
    init(session: ProfileSession, navigation: LibraryNavigation = LibraryNavigation()) {
        self.init(navigation: navigation, presenter: ProfilePresenter(session: session))
    }
}
