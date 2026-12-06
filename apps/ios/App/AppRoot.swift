import Core
import SwiftUI

/// The app is the shell, signed in or out, as the website; "Update
/// tvseri.es" replaces it when the server refuses this build. One branch for
/// both session phases, so signing in or out keeps the tab and its stack.
struct AppRoot: View {
    @Environment(AppModel.self) private var model
    @Environment(\.scenePhase) private var scenePhase

    var body: some View {
        content
            .windowLayout()
            .tint(.white)
            .task(id: scenePhase) {
                if scenePhase == .active { await model.refresh() }
            }
    }

    @ViewBuilder private var content: some View {
        if model.phase == .updateRequired {
            UpdateView()
        } else {
            ShellView()
        }
    }
}
