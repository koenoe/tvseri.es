import Core
import SwiftUI

/// The Library's Circle: the people you follow and who follow you, closest
/// taste first, or on a member's Library who they follow or who follows
/// them (the server's words). A row opens their Library; Follow toasts with
/// its Undo. The bar (ACTION-AUDIT §0): a member's Filter (Following or
/// Followers), mounted from the first frame and hidden on yours, never
/// created by an `if`. Yours has no bar action: Find people's user-plus
/// read as a Follow button that opened Search (owner, 11 Dec); people are
/// found in Search.
struct LibraryCirclePage: View {
    let session: ProfileSession

    @Environment(ProfilePresenter.self) private var presenter
    @Environment(\.libraryIsOwner) private var isOwner

    var body: some View {
        LibraryPageHost(session: session, section: .circle) {
            VStack(alignment: .leading, spacing: Spacing.s24) {
                LibraryPageTitle(title: session.circle?.copy.title ?? "Circle", summary: session.circle.map { $0.copy.counts ?? "" })
                ProfileCircleView(session: session, toast: presenter.toast)
            }
        }
        .libraryNavigationTitle("Circle")
        .tabToolbar {
            // A member's two lists; yours are both on the page.
            LibraryFilterToolbarItem(isEnabled: session.circle?.copy.followers != nil, isHidden: isOwner) {
                presenter.open(.circleFilter)
            }
        }
    }
}
