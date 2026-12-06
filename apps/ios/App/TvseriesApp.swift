import Core
import SwiftUI

@main
struct TvseriesApp: App {
    /// Built once at launch. `nil` only for a misconfigured build, which the
    /// app's tests catch.
    @State private var model = TvseriesApp.makeModel()
    private let diagnostics = DiagnosticsLog()

    var body: some Scene {
        WindowGroup {
            Group {
                if let model {
                    AppRoot()
                        .environment(model)
                        #if DEBUG
                        .environment(\.launchOptions, .fromArguments)
                        #endif
                } else {
                    Color(.ground).ignoresSafeArea()
                }
            }
            .task { await diagnostics.run() }
            #if DEBUG
            .onAppear {
                FrameRecorder.startIfAsked()
                SlowAnimations.startIfAsked()
            }
            #endif
        }
    }

    private static func makeModel() -> AppModel? {
        #if DEBUG
        if let demo = DemoServices.fromLaunchArguments() {
            return AppModel(services: demo)
        }
        #endif
        guard let services = AppServices.live(notifications: UserNotificationsClearing(), background: UIKitBackground()) else {
            return nil
        }
        services.clearStaleSessionOnFirstLaunch()
        return AppModel(services: services)
    }
}
