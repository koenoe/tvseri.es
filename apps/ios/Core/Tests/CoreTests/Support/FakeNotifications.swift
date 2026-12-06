import Core
import Synchronization

/// Pending notifications, as the device would hold them.
final class FakeNotifications: NotificationClearing {
    private let pending = Mutex<[String]>([])

    var identifiers: [String] { pending.withLock { $0 } }

    func schedule(_ identifier: String) {
        pending.withLock { $0.append(identifier) }
    }

    func removeAll() async {
        pending.withLock { $0.removeAll() }
    }
}
