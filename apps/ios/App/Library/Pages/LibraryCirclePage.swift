import Core
import SwiftUI

/// The Library's Circle: the people you follow and who follow you, closest
/// taste first. A row pushes their page; Follow toasts with its Undo; Find
/// people sits in the toolbar and opens Search on "@".
struct LibraryCirclePage: View {
    let session: ProfileSession
    /// Pushes a member's page; unset, a row pushes `MemberRoute`.
    var onOpenMember: ((String) -> Void)?

    @Environment(ProfilePresenter.self) private var presenter
    @Environment(\.openSearchWithQuery) private var openSearchWithQuery
    @Environment(\.legibilityWeight) private var legibility

    var body: some View {
        LibraryPageHost(session: session, section: .circle) {
            VStack(alignment: .leading, spacing: Spacing.s24) {
                LibraryPageTitle(title: session.circle?.copy.title ?? "Circle", summary: session.circle?.copy.counts ?? "")
                ProfileCircleView(session: session, toast: presenter.toast, onOpenMember: onOpenMember, showsHead: false)
            }
        }
        .libraryNavigationTitle("Circle")
        .toolbar {
            if let openSearchWithQuery {
                ToolbarItem(placement: .primaryAction) {
                    Button {
                        openSearchWithQuery("@")
                    } label: {
                        Label("Find people", glyph: .userPlus15, bold: legibility == .bold)
                    }
                }
            }
        }
    }
}
