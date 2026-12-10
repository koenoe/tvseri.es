import Core
import SwiftUI

/// Overview, the Library's first page (the web's `/u/{you}`): your full
/// identity where the menu isn't beside the page, Get started, Up next with
/// In progress, the six lanes, From your circle, Favourites, Recently
/// watched, then Pick one and the year so far (LIBRARY-STRUCTURE-10DEC).
struct LibraryOverviewPage: View {
    @Bindable var session: ProfileSession
    var onSelectSection: (LibraryDestination) -> Void = { _ in }
    var onOpenLibrary: (ProfileLibrary.Shelf, ProfileLibrary.WithFilter?) -> Void = { _, _ in }

    @Environment(AppModel.self) private var model
    @Environment(ProfilePresenter.self) private var presenter
    @Environment(LibraryNavigation.self) private var navigation
    @Environment(\.pose) private var pose

    var body: some View {
        #if DEBUG
        let _ = LayoutProbe.hit(.overviewBody)
        #endif
        // The pose this body reads, not the one the navigation adopted a
        // frame later, so a fold never draws the identity twice.
        let showsIdentity = navigation.overviewShowsIdentity(in: LibrarySplitView.layout(for: pose))
        LibraryPageHost(session: session, section: .overview) {
            VStack(alignment: .leading, spacing: pose == .wide ? Spacing.s48 : Spacing.s32) {
                if showsIdentity {
                    ProfileSessionHeader(
                        session: session,
                        toast: presenter.toast,
                        onSelectCircle: { onSelectSection(.circle) }
                    )
                    .recordsSnapshotFrame("overview-identity")
                }

                ProfileOverviewView(
                    session: session,
                    toast: presenter.toast,
                    onSelectSection: onSelectSection,
                    onOpenLibrary: onOpenLibrary,
                    onOpenRemote: { seriesID, title, poster, backdrop, color, frame in
                        presenter.openRemote(seriesID: seriesID, title: title, poster: poster, backdrop: backdrop, color: color, frame: frame, model: model)
                    },
                    onOpenRemoteFromMenu: { seriesID, title, poster, backdrop, color in
                        presenter.openRemote(seriesID: seriesID, title: title, poster: poster, backdrop: backdrop, color: color, model: model)
                    },
                    onOpenHistory: { seriesID, title, poster, backdrop, color in
                        presenter.openHistory(seriesID: seriesID, title: title, poster: poster, backdrop: backdrop, color: color, model: model)
                    }
                )
            }
        }
        .libraryNavigationTitle(LibraryDestination.overview.title(isOwner: true))
        .refreshable { await session.loadOverview(model: model, force: true) }
    }
}
