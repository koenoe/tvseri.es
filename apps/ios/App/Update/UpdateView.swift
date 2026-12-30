import Core
import SwiftUI

/// The server no longer accepts this build (426): one screen, one way on.
/// It stands above the welcome screen and the app alike. The scenes are the
/// one read such a build still gets, so its words and stills stay current.
struct UpdateView: View {
    @Environment(AppModel.self) private var model
    @State private var turn = SceneDeck.next(.update, count: AppScenes.bundledFallback.update.stills.count, defaults: AppLaunch.defaults)

    var body: some View {
        let scene = model.scenes.update
        let stills = scene.stills.isEmpty ? AppScenes.bundledFallback.update.stills : scene.stills
        UpdateScreen(scene: scene, still: stills[turn % stills.count])
            .task { await model.refreshScenes() }
    }
}

#if DEBUG
#Preview {
    UpdateView()
        .environment(DemoServices.model(.update))
}
#endif
