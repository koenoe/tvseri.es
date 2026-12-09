import Core
import SwiftUI

/// The You tab. Signed out it renders the Option A rotating `SignedOutScreen`
/// (`S04E01 · SIGN IN NEEDED`); signed in it renders the member's profile with
/// a gear for Settings top trailing.
struct YouRoot: View {
    private let externalSection: Binding<YouSection>?
    private let externalPath: Binding<NavigationPath>?
    private let signInSceneIndex: Int
    private let onKeepBrowsing: () -> Void
    private let onOpenSettings: () -> Void
    @State private var localSection = YouSection.overview
    @State private var localPath = NavigationPath()

    @Environment(AppModel.self) private var model
    @Environment(\.legibilityWeight) private var legibility

    init(
        section: Binding<YouSection>? = nil,
        path: Binding<NavigationPath>? = nil,
        signInSceneIndex: Int = 0,
        onKeepBrowsing: @escaping () -> Void = {},
        onOpenSettings: @escaping () -> Void = {}
    ) {
        self.externalSection = section
        self.externalPath = path
        self.signInSceneIndex = signInSceneIndex
        self.onKeepBrowsing = onKeepBrowsing
        self.onOpenSettings = onOpenSettings
    }

    var body: some View {
        let binding = externalPath ?? $localPath
        NavigationStack(path: binding) {
            content
                .navigationTitle(Text(.tabYou))
                .toolbarTitleDisplayMode(.inline)
                .toolbar(removing: .title)
                .toolbar {
                    if model.phase == .signedIn {
                        ToolbarItem(placement: .topBarTrailing) {
                            Button(action: onOpenSettings) {
                                Label(.settings, glyph: .settings22, bold: legibility == .bold)
                            }
                        }
                    }
                }
                .seriesNavigation()
                .memberNavigation(path: binding)
        }
        .ignoresSafeArea(.keyboard)
    }

    @ViewBuilder private var content: some View {
        if model.phase == .signedIn {
            YouScreen(
                section: externalSection ?? $localSection,
                onOpenSettings: onOpenSettings
            )
        } else {
            let signIn = model.scenes.signIn
            let fallback = AppScenes.bundledFallback.signIn.scenes[0]
            let scene = signIn.scenes.isEmpty
                ? fallback
                : signIn.scenes[((signInSceneIndex % signIn.scenes.count) + signIn.scenes.count) % signIn.scenes.count]
            SignedOutScreen(signIn: signIn, scene: scene, onKeepBrowsing: onKeepBrowsing)
        }
    }
}
