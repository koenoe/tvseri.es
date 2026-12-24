import Core
import SwiftUI

/// The landing, the Library's first page and the profile's own (the web's
/// `/u/{name}`, owner and member alike; no menu row, the menu's identity
/// opens it): the web's overview blocks (`ProfileOverviewView`), from the
/// first (Up next; a member's match card). Whose it is says the bar's
/// identity pill where the menu isn't on screen (`LibraryIdentityPill`),
/// and the menu's head where it is: no header in the page (owner, 11 Dec).
struct LibraryOverviewPage: View {
    let session: ProfileSession

    @Environment(AppModel.self) private var model
    @Environment(ProfilePresenter.self) private var presenter
    @Environment(LibraryNavigation.self) private var navigation

    var body: some View {
        #if DEBUG
        let _ = LayoutProbe.hit(.overviewBody)
        #endif
        LibraryPageHost(session: session, section: .overview) {
            ProfileOverviewView(
                session: session,
                toast: presenter.toast,
                onSelectSection: { navigation.select($0) },
                onOpenLibrary: { navigation.open($0, lens: $1, in: session) },
                onOpenRemote: { presenter.openRemote($0, frame: $1, model: model) },
                onOpenHistory: { presenter.openHistory($0, model: model) }
            )
            // Room under the bar for the first block's head (owner, 11 Dec:
            // Up next sat tight under the identity pill); open wide beside
            // the sidebar, the head level with the sidebar's bar.
            .libraryPageTop(.head)
        }
        // Named by the handle, as the web's `/u/{name}` (VoiceOver, Back).
        .libraryNavigationTitle("@\(session.username)")
        .refreshable { await session.loadOverview(model: model, force: true) }
    }
}
