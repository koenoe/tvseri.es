import Core
import SwiftUI

/// The Library collapsed (closed), as iOS collapses a split view: the root
/// list. The compact identity (in the place of the "Library" title), your
/// Up next card (and Paused while there's no card), then a row per
/// destination, each pushing its page. A member's has no Up next of yours
/// to show: their identity, then the rows (their overview's head, the
/// match card, is Overview's).
struct LibraryRootList: View {
    @Bindable var session: ProfileSession
    let facts: LibraryMenuFacts

    @Environment(LibraryNavigation.self) private var navigation
    @Environment(ProfilePresenter.self) private var presenter
    @Environment(AppModel.self) private var model
    @Environment(\.libraryIsOwner) private var isOwner

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: Spacing.s16) {
                LibraryIdentity(session: session, toast: presenter.toast)

                if isOwner {
                    LibraryHubSections(session: session)
                }

                rows
                    .padding(.horizontal, -Spacing.s12)
            }
            .padding(.horizontal, Spacing.page)
            .padding(.top, 36)
            .padding(.bottom, Spacing.s40)
            .frame(maxWidth: .infinity, alignment: .leading)
        }
        .scrollIndicators(.hidden)
        .background(Color(.ground))
    }

    private var rows: some View {
        VStack(spacing: MenuRow.spacing) {
            ForEach(LibraryDestination.menu(signedIn: model.phase == .signedIn, counts: facts.counts, shown: navigation.shown), id: \.self) { destination in
                LibraryMenuRow(
                    destination: destination,
                    style: .root,
                    // The Up next card sits just above: Overview needs no line.
                    subtitle: destination == .overview ? nil : facts.subtitles[destination],
                    count: facts.counts[destination]
                ) {
                    navigation.select(destination)
                }
            }
        }
    }
}
