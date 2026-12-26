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
        /// Nil with nothing ahead, or a mark only a later build draws: the
        /// row's own icon stands there
        public let mark: Mark?
        public let on: Bool
        public let title: String

        public func line(now: Date, timeZone: TimeZone = .current) -> String {
            lineAt?.line(now: now, timeZone: timeZone) ?? line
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
    public let rows: [Row]
    public let words: Words

    private init(lede: String, rows: [Row], words: Words) {
        self.lede = lede
        self.rows = rows
        self.words = words
    }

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

    /// How many kinds the member hears about
    public var onCount: Int { rows.count(where: \.on) }

    /// What the page is drawn with until its answer is in: the words as the
    /// server has them, rows in words that give them their size
    public static let placeholder = NotificationsPage(
        lede: "Choose what you want to hear about.",
        rows: NotificationKind.allCases.map { Row(id: $0, line: "All of them are running", title: "Stopped syncs") },
        words: Words(
            denied: Card(action: "Open Settings", line: "Turn them on there first.", title: "Off in iOS"),
            unasked: Card(action: "Turn on", line: "iOS asks you once.", title: "Not on yet")
        )
    )

    public static let screen = Screen<NotificationsPage>(key: "settings-notifications", path: "/api/app/me/notifications")
}

extension NotificationsPage.Row {
    private enum CodingKeys: String, CodingKey {
        case id, line, lineAt, mark, on, title
    }

    fileprivate init(id: NotificationKind, line: String, title: String) {
        self.id = id
        self.line = line
        self.title = title
        lineAt = nil
        mark = nil
        on = true
    }

    public init(from decoder: any Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        id = try container.decode(NotificationKind.self, forKey: .id)
        line = try container.decode(String.self, forKey: .line)
        // A day it can't word would leave "All of Tulsa King is out" on its own
        lineAt = try container.decodeIfPresent(Moment.self, forKey: .lineAt)
        mark = container.section(Mark.self, forKey: .mark)
        on = try container.decode(Bool.self, forKey: .on)
        title = try container.decode(String.self, forKey: .title)
    }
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
