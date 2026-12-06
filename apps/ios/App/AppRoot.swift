import Core
import SwiftUI

/// The first screen: the welcome screen, the app, or "Update tvseri.es",
/// which stands above both when the server refuses this build.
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
        switch model.phase {
        case .signedOut: WelcomeView()
        case .signedIn: ShellView()
        case .updateRequired: UpdateView()
        }
    }
}
