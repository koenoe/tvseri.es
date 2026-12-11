import Core
import SwiftUI

/// The landing, the Library's first page and the profile's own (the web's
/// `/u/{name}`, owner and member alike; no menu row, the menu's identity
/// opens it): the full identity where the menu isn't beside the page, then
/// the web's overview blocks (`ProfileOverviewView`).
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
        // Named by the handle, as the web's `/u/{name}` (VoiceOver, Back).
        .libraryNavigationTitle("@\(session.username)")
        .refreshable { await session.loadOverview(model: model, force: true) }
    }
}
