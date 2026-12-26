import UserNotifications

/// What holding a message offers, by the category the server gives it
/// (`categoryOf` in the API's `notify/sender.ts`).
enum PushAction: String {
    case favourite, stop

    /// A finished series has its heart too; the first sync's message has no
    /// row to stop, so no category
    static var categories: Set<UNNotificationCategory> {
        [category("finished", [.favourite, .stop]), category("message", [.stop])]
    }

    private static func category(_ id: String, _ actions: [PushAction]) -> UNNotificationCategory {
        UNNotificationCategory(identifier: id, actions: actions.map(\.button), intentIdentifiers: [])
    }

    private var button: UNNotificationAction {
        switch self {
        case .favourite:
            UNNotificationAction(identifier: rawValue, title: String(localized: .favourite), icon: UNNotificationActionIcon(systemImageName: "heart"))
        case .stop:
            UNNotificationAction(identifier: rawValue, title: String(localized: .stopMessages), icon: UNNotificationActionIcon(systemImageName: "bell.slash"))
        }
    }
}
