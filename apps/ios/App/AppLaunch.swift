import Core
import SwiftUI

/// What the app builds once at launch. `model` is `nil` only for a
/// misconfigured build, which the app's tests catch.
final class AppLaunch {
    static let shared = AppLaunch()

    let model = AppLaunch.makeModel()
    let diagnostics = DiagnosticsLog()

    private init() {}

    private static func makeModel() -> AppModel? {
        PerfSignposts.nextFrame = NextFrame.wait
        #if DEMO
        if let demo = DemoServices.fromLaunchArguments() {
            // Fresh, as its snapshots are: a UI test never meets the Recent
            // an earlier suite left on the simulator.
            SearchSession.clearAllRecent()
            return AppModel(services: demo)
        }
        #endif
        guard let services = AppServices.live(notifications: UserNotificationsClearing(), background: UIKitBackground(), forgetConnections: { await ConnectionWebStore.forgetAll() }) else {
            return nil
        }
        services.clearStaleSessionOnFirstLaunch()
        return AppModel(services: services)
    }
}
