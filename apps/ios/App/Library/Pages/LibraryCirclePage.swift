import Core
import SwiftUI

/// The Library's Circle: the people you follow and who follow you, closest
/// taste first, or on a member's Library who they follow and who follows
/// them (the server's words). A row opens their Library; Follow toasts with
/// its Undo; on yours Find people sits in the toolbar and opens Search on
/// "@" (the web's visitor circle has none).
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
        .toolbar {
            if isOwner, let openSearchWithQuery {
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
