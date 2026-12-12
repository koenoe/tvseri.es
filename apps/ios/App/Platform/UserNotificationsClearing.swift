import Core
import UserNotifications

/// The device's notification centre, cleared when a session ends.
struct UserNotificationsClearing: NotificationClearing {
    func removeAll() async {
        let center = UNUserNotificationCenter.current()
        center.removeAllPendingNotificationRequests()
        center.removeAllDeliveredNotifications()
    }
}
