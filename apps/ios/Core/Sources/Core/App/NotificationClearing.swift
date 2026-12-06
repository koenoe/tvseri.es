/// The device's scheduled and delivered notifications, cleared when a session
/// ends: a calendar reminder for the last member must not reach the next.
public protocol NotificationClearing: Sendable {
    func removeAll() async
}
