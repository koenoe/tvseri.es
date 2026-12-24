import Core
import SwiftUI

/// The Library tab. Signed out it renders the Option A rotating
/// `SignedOutScreen` (`S04E01 · SIGN IN NEEDED`); signed in, the owner's
/// Library (`OwnerLibrary`) over one `ProfileSession` and one
/// presentation host, kept while the member stays the same.
struct LibraryRoot: View {
    let navigation: LibraryNavigation
    var signInSceneIndex = 0
    var onKeepBrowsing: () -> Void = {}

    @Environment(AppModel.self) private var model
    /// The presentation host of the member's own Library session
    /// (`AppModel.ownerProfile`): unnamed until the member is known, so the
    /// Library draws its tree on placeholder answers from the first frame,
    /// and a new one with each member, so nothing of the last one shows.
    @State private var presenters = OwnerPresenter()

    var body: some View {
        @Bindable var navigation = navigation
        Group {
            if model.phase == .signedIn {
                OwnerLibrary(navigation: navigation, presenter: presenters.presenter(for: model.ownerProfile))
            } else {
                // The shell pushes Search's results onto `navigation.path`:
                // without it and the destinations, a result closed Search and
                // opened nothing (9 Dec, on the Duo).
                NavigationStack(path: $navigation.path) {
                    signedOut
                        .navigationTitle(Text(.tabLibrary))
                        .toolbarTitleDisplayMode(.inline)
                        .toolbar(removing: .title)
                        .seriesNavigation()
                        .memberNavigation()
                        .settingsNavigation()
                        .landingNavigation(path: $navigation.path)
                }
            }
        }
        .ignoresSafeArea(.keyboard)
        // History asked for from Home's sync note: its source's diary. The
        // owner's session is watched too: one still unnamed reads nothing, so
        // the request waits for the named one.
        .onChange(of: HistoryTask(request: navigation.historyRequest, owner: model.ownerProfile.username), initial: true) {
            let owner = model.ownerProfile
            guard let request = navigation.takeHistoryRequest(for: owner) else { return }
            Task { await owner.showHistory(from: request.source, model: model) }
        }
    }

    private var signedOut: some View {
        let signIn = model.scenes.signIn
        let fallback = AppScenes.bundledFallback.signIn.scenes[0]
        let count = signIn.scenes.count
        let scene = signIn.scenes.isEmpty
            ? fallback
            : signIn.scenes[((signInSceneIndex % count) + count) % count]
        return SignedOutScreen(signIn: signIn, scene: scene, onKeepBrowsing: onKeepBrowsing)
    }
}

/// One presentation host per owner session, made in the frame the session
/// changes: an `onChange` swap would draw one frame of the last member's.
@MainActor
final class OwnerPresenter {
    private var current: ProfilePresenter?

    func presenter(for session: ProfileSession) -> ProfilePresenter {
        if let current, current.session === session { return current }
        let presenter = ProfilePresenter(session: session)
        current = presenter
        return presenter
    }
}

/// What History's sync-note request runs for: the request, on this owner.
private struct HistoryTask: Equatable {
    let request: LibraryNavigation.HistoryRequest?
    let owner: String
}
