import Core
import UIKit
import UserNotifications

/// iOS's notification centre and Apple's push service
/// (`UNUserNotificationCenter`, `registerForRemoteNotifications`). The
/// phone's address comes back through `AppDelegate`.
struct ApplePush: PushSystem {
    /// A build signed for development carries its profile, and Apple's
    /// sandbox gives its address; TestFlight's and the App Store's have none
    let service: PushService = Bundle.main.path(forResource: "embedded", ofType: "mobileprovision") == nil ? Self.unsigned : .sandbox

    #if targetEnvironment(simulator)
    private static let unsigned = PushService.sandbox
    #else
    private static let unsigned = PushService.production
    #endif

    func permission() async -> PushPermission {
        switch await UNUserNotificationCenter.current().notificationSettings().authorizationStatus {
        case .notDetermined: .unasked
        case .denied: .denied
        default: .on
        }
    }

    func ask() async -> PushPermission {
        _ = try? await UNUserNotificationCenter.current().requestAuthorization(options: [.alert, .badge, .sound])
        return await permission()
    }

    func register() async {
        await UIApplication.shared.registerForRemoteNotifications()
    }

    func unregister() async {
        await UIApplication.shared.unregisterForRemoteNotifications()
        UNUserNotificationCenter.current().removeAllDeliveredNotifications()
        await clearBadge()
    }

    func clearBadge() async {
        try? await UNUserNotificationCenter.current().setBadgeCount(0)
    }
}
