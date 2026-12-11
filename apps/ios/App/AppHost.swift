import SwiftUI

/// The app's root: the model, built once at launch, and the diagnostics log.
struct AppHost: View {
    nonisolated init() {}

    var body: some View {
        let launch = AppLaunch.shared
        Group {
            if let model = launch.model {
                AppRoot()
                    .environment(model)
                    #if DEBUG
                    .environment(\.launchOptions, .fromArguments)
                    #endif
            } else {
                Color(.ground).ignoresSafeArea()
            }
        }
        .task { await launch.diagnostics.run() }
        #if DEBUG
        .onAppear { FrameRecorder.startIfAsked() }
        #endif
    }
}
