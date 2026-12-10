import Core
import SwiftUI

/// The Library's menu: open wide beside the page, held tall and closed
/// sliding over it: the sidebar's menu (`X-hub-root`'s frosted panel) beside the page it shows.
/// Your compact identity heads it in the place of the "Library" title
/// (LIBRARY-STRUCTURE-10DEC), then the rows in the web's tab order, with
/// glyphs and counts, the shown page marked.
struct LibraryMenu: View {
    @Bindable var session: ProfileSession
    let facts: LibraryMenuFacts

    @Environment(LibraryNavigation.self) private var navigation
    @Environment(ProfilePresenter.self) private var presenter
    @Environment(AppModel.self) private var model

    var body: some View {
        VStack(alignment: .leading, spacing: Spacing.s12) {
            LibraryIdentity(session: session, toast: presenter.toast)
                .padding(.horizontal, Spacing.s12)

            ScrollView {
                VStack(spacing: MenuRow.spacing) {
                    ForEach(LibraryDestination.menu(signedIn: model.phase == .signedIn, counts: facts.counts, shown: navigation.shown), id: \.self) { destination in
                        row(destination)
                    }
                }
            }
            .scrollIndicators(.hidden)
            .scrollBounceBehavior(.basedOnSize)
        }
        .padding(EdgeInsets(top: Spacing.s24, leading: Spacing.s12, bottom: Spacing.s12, trailing: Spacing.s12))
    }

    private func row(_ destination: LibraryDestination) -> some View {
        LibraryMenuRow(
            destination: destination,
            selected: navigation.shown == destination,
            // Overview names the next episode in place of a count.
            subtitle: destination == .overview ? facts.subtitles[destination] : nil,
            count: facts.counts[destination]
        ) {
            navigation.select(destination)
        }
    }
}
