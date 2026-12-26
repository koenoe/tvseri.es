import Core
import UIKit
import UserNotifications

/// What only a delegate hears: the phone's address from Apple, and a
/// message's tap or button, which may be what launched the app: it has to
/// be listening before the launch ends.
final class AppDelegate: NSObject, UIApplicationDelegate {
    func application(_ application: UIApplication, didFinishLaunchingWithOptions options: [UIApplication.LaunchOptionsKey: Any]? = nil) -> Bool {
        guard !AppHost.hostsUnitTests else { return true }
        let center = UNUserNotificationCenter.current()
        center.delegate = self
        center.setNotificationCategories(PushAction.categories)
        return true
    }

    func application(_ application: UIApplication, didRegisterForRemoteNotificationsWithDeviceToken address: Data) {
        Task { await AppLaunch.shared.model?.registerPhone(address) }
    }
}

extension AppDelegate: @MainActor UNUserNotificationCenterDelegate {
    /// The app on screen: the message drops in over it, without a sound
    func userNotificationCenter(
        _ center: UNUserNotificationCenter,
        willPresent notification: UNNotification,
        withCompletionHandler done: @escaping (UNNotificationPresentationOptions) -> Void
    ) {
        done([.banner, .list, .badge])
    }

    /// iOS keeps the app awake for a button until `done`
    func userNotificationCenter(
        _ center: UNUserNotificationCenter,
        didReceive response: UNNotificationResponse,
        withCompletionHandler done: @escaping () -> Void
    ) {
        guard let model = AppLaunch.shared.model,
              let message = PushMessage(userInfo: response.notification.request.content.userInfo)
        else { return done() }
        switch PushAction(rawValue: response.actionIdentifier) {
        case .favourite:
            Task {
                if let series = message.favourite { await model.favourite(series) }
                done()
            }
        case .stop:
            Task {
                if let kind = message.kind { try? await model.setNotifications(kind, on: false) }
                done()
            }
        case nil:
            if response.actionIdentifier == UNNotificationDefaultActionIdentifier { model.tapped(message) }
            done()
        }
    }
}
