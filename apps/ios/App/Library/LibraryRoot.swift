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
    var onOpenSettings: () -> Void = {}

    @Environment(AppModel.self) private var model
    @State private var presenter: ProfilePresenter?

    var body: some View {
        Group {
            if model.phase == .signedIn {
                if let presenter {
                    LibrarySplitView(navigation: navigation, presenter: presenter, onOpenSettings: onOpenSettings)
                }
            } else {
                NavigationStack {
                    signedOut
                        .navigationTitle(Text(.tabLibrary))
                        .toolbarTitleDisplayMode(.inline)
                        .toolbar(removing: .title)
                }
            }
        }
        .ignoresSafeArea(.keyboard)
        .onAppear { ensurePresenter() }
        .onChange(of: model.me?.username) { _, _ in ensurePresenter() }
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
    /// Before the member is known the Library draws its own tree on
    /// placeholder answers (an unnamed session that reads nothing), so the
    /// first frame is the real page, never an empty ground.
    private func ensurePresenter() {
        let username = model.me?.username ?? ""
        if presenter == nil || (!username.isEmpty && presenter?.session.username != username.lowercased()) {
            presenter = ProfilePresenter(session: ProfileSession(username: username))
        }
    }
}
