import SwiftUI

/// The app's root: the model, built once at launch, and the diagnostics log.
struct AppHost: View {
    nonisolated init() {}

    /// The app hosts its own unit tests, which draw in windows of their own.
    /// Its screens stay away meanwhile: under every test window they went
    /// on loading, failing to reach the stub hosts and paging Home's
    /// Spotlight every 8 s on the main thread a test was timing (12 Dec,
    /// 300 ms in one Search open). UI tests launch the app as it ships.
    static let hostsUnitTests = ProcessInfo.processInfo.environment["XCTestConfigurationFilePath"] != nil

    var body: some View {
        let launch = AppLaunch.shared
        Group {
            if let model = launch.model, !Self.hostsUnitTests {
                AppRoot()
                    .environment(model)
                    .defaultAppStorage(AppLaunch.defaults)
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
