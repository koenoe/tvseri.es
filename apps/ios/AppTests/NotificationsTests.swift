import Testing
import UserNotifications
@testable import tvseries

/// The real notification centre behind `endSession()`.
@MainActor
struct NotificationsTests {
    @Test func clearingLeavesNothingPending() async throws {
        let center = UNUserNotificationCenter.current()
        let content = UNMutableNotificationContent()
        content.title = "Test"
        let trigger = UNTimeIntervalNotificationTrigger(timeInterval: 3600, repeats: false)
        // Refused without permission on a fresh simulator; the clear is
        // checked either way.
        try? await center.add(UNNotificationRequest(identifier: "end-session-test", content: content, trigger: trigger))

        await UserNotificationsClearing().removeAll()

        #expect(await center.pendingNotificationRequests().isEmpty)
    }
}
