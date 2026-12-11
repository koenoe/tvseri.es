import Core
import SwiftUI

/// The Library's Circle: the people you follow and who follow you, closest
/// taste first, or on a member's Library who they follow or who follows
/// them (the server's words). A row opens their Library; Follow toasts with
/// its Undo. The bar (ACTION-AUDIT §0): a member's Filter (Following or
/// Followers), your Find people, which opens Search on "@" (the web's
/// visitor circle has none). Both are mounted from the first frame and
/// switched with `.hidden()`, never created by an `if`.
struct LibraryCirclePage: View {
    let session: ProfileSession

    @Environment(ProfilePresenter.self) private var presenter
    @Environment(\.openSearchWithQuery) private var openSearchWithQuery
    @Environment(\.legibilityWeight) private var legibility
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

            ToolbarItem(placement: .topBarTrailing) {
                Button {
                    openSearchWithQuery?("@")
                } label: {
                    Label("Find people", glyph: .userPlus15, bold: legibility == .bold)
                }
            }
            .visibilityPriority(.high)
            .tabHidden(!isOwner || openSearchWithQuery == nil)
        }
    }
}
