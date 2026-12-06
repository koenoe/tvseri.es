import Core
import SwiftUI

/// The app is the shell, signed in or out, as the website; "Update
/// tvseri.es" replaces it when the server refuses this build. One branch for
/// both session phases, so signing in or out keeps the tab and its stack.
struct AppRoot: View {
    @Environment(AppModel.self) private var model
    @Environment(\.scenePhase) private var scenePhase
    @State private var wide = false

    var body: some View {
        content
            .environment(\.kitWide, wide)
            .onGeometryChange(for: Bool.self) { $0.size.width >= 768 } action: { wide = $0 }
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
