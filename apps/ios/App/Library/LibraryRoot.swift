import Core
import SwiftUI

/// The Library tab. Signed out it renders the Option A rotating
/// `SignedOutScreen` (`S04E01 · SIGN IN NEEDED`); signed in, the owner's
/// Library: the hub's split view over one `ProfileSession` and one
/// presentation host, kept while the member stays the same.
struct LibraryRoot: View {
    let navigation: LibraryNavigation
    var signInSceneIndex = 0
    var onKeepBrowsing: () -> Void = {}

    @Environment(AppModel.self) private var model
    /// Unnamed until the member is known: the Library draws its own tree on
    /// placeholder answers from the first frame, never an empty ground.
    @State private var presenter = ProfilePresenter(session: ProfileSession(username: ""))

    var body: some View {
        @Bindable var navigation = navigation
        Group {
            if model.phase == .signedIn {
                LibrarySplitView(navigation: navigation, presenter: presenter)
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
                        .landingNavigation(path: $navigation.path)
                        .memberNavigation(path: $navigation.path)
                }
            }
        }
        .ignoresSafeArea(.keyboard)
        .onAppear { ensurePresenter() }
        .onChange(of: model.me?.username) { _, _ in ensurePresenter() }
        // History asked for from Home's sync note: its source's diary.
        .task(id: navigation.historyRequest) {
            guard let request = navigation.historyRequest else { return }
            ensurePresenter()
            await presenter.session.showHistory(from: request.source, model: model)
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

    /// One session (and host) per member: a new member starts afresh.
    private func ensurePresenter() {
        guard let username = model.me?.username, !username.isEmpty else { return }
        if presenter.session.username != username.lowercased() {
            presenter = ProfilePresenter(session: ProfileSession(username: username))
        }
    }
}
