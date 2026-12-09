import Core
import SwiftUI

/// A profile page in the Library: the identity header (Follow in it on a
/// member's page) over the Overview: a member's match card, Watching now and
/// New to you; your own public parts (favourites, recently watched, the year).
struct LibraryProfileBody: View {
    @Bindable var session: ProfileSession
    var onSelectSection: (YouSection) -> Void = { _ in }
    var onOpenLibrary: (ProfileLibrary.Shelf, ProfileLibrary.WithFilter?) -> Void = { _, _ in }
    var onOpenSettings: () -> Void = {}

    @Environment(AppModel.self) private var model
    @Environment(ProfilePresenter.self) private var presenter
    @Environment(\.pose) private var pose

    var body: some View {
        VStack(alignment: .leading, spacing: pose == .wide ? Spacing.s48 : Spacing.s32) {
            ProfileSessionHeader(
                session: session,
                toast: presenter.toast,
                onSelectCircle: { onSelectSection(.circle) },
                onOpenSettings: onOpenSettings
            )

            ProfileOverviewView(
                session: session,
                toast: presenter.toast,
                onSelectSection: onSelectSection,
                onOpenLibrary: onOpenLibrary,
                onOpenRemote: { seriesID, title, poster, backdrop, color, frame in
                    presenter.openRemote(seriesID: seriesID, title: title, poster: poster, backdrop: backdrop, color: color, frame: frame, model: model)
                },
                onOpenRemoteFromMenu: { seriesID, title, poster, backdrop, color in
                    presenter.openRemote(seriesID: seriesID, title: title, poster: poster, backdrop: backdrop, color: color, fromContextMenu: true, model: model)
                },
                onOpenHistory: { seriesID, title, poster, backdrop, color in
                    presenter.openHistory(seriesID: seriesID, title: title, poster: poster, backdrop: backdrop, color: color, model: model)
                },
                showsOwnerLanes: false
            )
        }
    }
}
