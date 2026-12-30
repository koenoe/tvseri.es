import Core
import SwiftUI

/// What the app builds once at launch. `model` is `nil` only for a
/// misconfigured build, which the app's tests catch.
final class AppLaunch {
    static let shared = AppLaunch()

    /// Demo launches must never clear the installed app's recents or rotate
    /// its scenes. Each gets its own preferences, like its page snapshots.
    static let defaults: UserDefaults = {
        #if DEMO
        if ProcessInfo.processInfo.arguments.contains("-TVSDemo") {
            return UserDefaults(suiteName: "demo-\(UUID().uuidString)")!
        }
        #endif
        return .standard
    }()

    let model = AppLaunch.makeModel()
    let diagnostics = DiagnosticsLog()

    private init() {}

    private static func makeModel() -> AppModel? {
        PerfSignposts.nextFrame = NextFrame.wait
        #if DEMO
        if let demo = DemoServices.fromLaunchArguments() {
            return AppModel(services: demo, defaults: defaults)
        }
        #endif
        guard let services = AppServices.live(background: UIKitBackground(), push: ApplePush()) else {
            return nil
        }
        services.clearStaleSessionOnFirstLaunch()
        return AppModel(services: services)
    }
}
