import Foundation

/// What the app may tell a member, as the rows of Settings' Notifications.
/// The first sync has no kind: the member asked for that one.
public enum NotificationKind: String, Codable, Sendable, Hashable, CaseIterable {
    case syncs, seasons, episodes, finished, followers
}

/// Settings' Notifications (`GET /api/app/me/notifications`): a row for each
/// kind of message with the next one the member would get, worded on the
/// server. Whether iOS lets the app send any is the phone's own to say.
public struct NotificationsPage: Decodable, Sendable, Equatable {
    public struct Row: Decodable, Sendable, Equatable, Identifiable {
        /// What stands before the row: whatever its next message is about
        public enum Mark: Sendable, Equatable {
            case level(SeriesMe.TasteLevel)
            case logo(image: String, name: String)
            case poster(String)
        }

        public let id: NotificationKind
        /// "All 5 are running", "Blue Lights, one to go"
        let line: String
        /// In place of `line` where it ends with a day ("Reacher tomorrow")
        let lineAt: Moment?
        /// Nil with nothing ahead: the row's own icon stands there
        public let mark: Mark?
        public var on: Bool
        public let title: String

        public func line(now: Date) -> String {
            lineAt?.line(now: now) ?? line
        }
    }

    /// The card over the rows while no message can come
    public struct Card: Decodable, Sendable, Equatable {
        public let action: String
        public let line: String
        public let title: String
    }

    public struct Words: Decodable, Sendable, Equatable {
        /// iOS was told no: its Settings are the only way back
        public let denied: Card
        /// iOS hasn't asked yet
        public let unasked: Card
    }

    public let lede: String
    public var rows: [Row]
    public let words: Words

    private enum CodingKeys: String, CodingKey {
        case lede, rows, words
    }

    /// A kind this build has no row for is left out
    public init(from decoder: any Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        lede = try container.decode(String.self, forKey: .lede)
        rows = try container.lossyList([Row].self, forKey: .rows)
        words = try container.decode(Words.self, forKey: .words)
    }

    public static let screen = Screen<NotificationsPage>(key: "settings-notifications", path: "/api/app/me/notifications")
}

extension NotificationsPage.Row.Mark: Decodable {
    private enum CodingKeys: String, CodingKey {
        case image, level, name, type
    }

    private enum Kind: String, Decodable {
        case level, logo, poster
    }

    public init(from decoder: any Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        switch try container.decode(Kind.self, forKey: .type) {
        case .level: self = .level(try container.decode(SeriesMe.TasteLevel.self, forKey: .level))
        case .logo: self = .logo(image: try container.decode(String.self, forKey: .image), name: try container.decode(String.self, forKey: .name))
        case .poster: self = .poster(try container.decode(String.self, forKey: .image))
        }
    }
}
