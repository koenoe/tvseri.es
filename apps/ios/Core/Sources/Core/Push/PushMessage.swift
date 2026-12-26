import Foundation

/// What a message carries for the app beside the words iOS shows
/// (`contract/push`, under `message`): where its tap goes, and what holding
/// it can do.
public struct PushMessage: Sendable, Equatable {
    public enum Place: Sendable, Equatable {
        /// `YYYY-MM-DD`
        case calendar(day: String)
        case circle
        /// A service's pass in Connected apps
        case connection(String)
        case member(String)
        case series(Int)
    }

    /// The series its heart is for
    public let favourite: Int?
    /// The row in Notifications it belongs to; nil for the first sync's
    public let kind: NotificationKind?
    /// Nil for a place only a later build has: its tap opens the app
    public let open: Place?

    /// `nil` for a message that isn't ours
    public init?(userInfo: [AnyHashable: Any]) {
        guard let ours = userInfo["message"] as? [String: Any],
              let data = try? JSONSerialization.data(withJSONObject: ours),
              let message = try? JSONDecoder().decode(Self.self, from: data)
        else { return nil }
        self = message
    }
}

extension PushMessage: Decodable {
    private enum CodingKeys: String, CodingKey {
        case favourite, kind, open
    }

    public init(from decoder: any Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        favourite = container.section(Int.self, forKey: .favourite)
        kind = container.section(NotificationKind.self, forKey: .kind)
        open = container.section(Place.self, forKey: .open)
    }
}

extension PushMessage.Place: Decodable {
    private enum CodingKeys: String, CodingKey {
        case day, screen, seriesId, service, username
    }

    private enum Screen: String, Decodable {
        case calendar, circle, connection, member, series
    }

    public init(from decoder: any Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        self = switch try container.decode(Screen.self, forKey: .screen) {
        case .calendar: .calendar(day: try container.decode(String.self, forKey: .day))
        case .circle: .circle
        case .connection: .connection(try container.decode(String.self, forKey: .service))
        case .member: .member(try container.decode(String.self, forKey: .username))
        case .series: .series(try container.decode(Int.self, forKey: .seriesId))
        }
    }
}
