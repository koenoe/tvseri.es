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
        /// What the row draws: whatever its next message is about, as the app
        /// shows it elsewhere. With nothing ahead it shows a series or a
        /// service all the same, set back.
        public enum Picture: Sendable, Equatable {
            /// Services flowing into tvseri.es: one or two, the row's own first
            case services([Service], ServicesState)
            /// A ticket with the series' poster: its days are `countdown`
            case season(image: String, ahead: Bool)
            /// The episode's still, or the series' wide picture; no code with
            /// nothing ahead
            case episode(image: String, code: String?)
            /// The next one to finish in front of up to two others
            case finished(next: Progress?, behind: [Poster])
            /// Whoever followed last; no name while nobody does, no level
            /// under a handful of shared series
            case member(username: String?, level: SeriesMe.TasteLevel?)
        }

        public struct Service: Decodable, Sendable, Equatable {
            public let image: String
            public let name: String
        }

        public enum ServicesState: String, Decodable, Sendable {
            /// Nothing is connected: these are ones that can be
            case none
            case running, stopped
        }

        public struct Progress: Decodable, Sendable, Equatable {
            public let done: Int
            public let image: String
            public let total: Int
        }

        public struct Poster: Decodable, Sendable, Equatable {
            public let image: String
            /// The member finished it; a popular one stands in for a new member
            public let seen: Bool
        }

        public let id: NotificationKind
        /// "All 5 are running", "Blue Lights, one to go"
        let line: String
        /// In place of `line` where it ends with a day ("Reacher tomorrow")
        let lineAt: Moment?
        public let on: Bool
        /// Nil for one only a later build draws: the row stands without
        public let picture: Picture?
        public let title: String

        public func line(now: Date, timeZone: TimeZone = .current) -> String {
            lineAt?.line(now: now, timeZone: timeZone) ?? line
        }

        /// The line in two, where it ends with a day: "@mara" and "on Monday"
        public func parts(now: Date, timeZone: TimeZone = .current) -> (words: String, day: String)? {
            lineAt.map { ($0.prefix, $0.words(now: now, timeZone: timeZone)) }
        }

        /// The days until the line's own, as a ticket counts them. Nil once
        /// it's past: a stored page opened offline days later.
        public func countdown(now: Date, timeZone: TimeZone = .current) -> RelativeDate.Countdown? {
            guard let lineAt else { return nil }
            let days = RelativeDate.daysTo(lineAt.date, now: now, timeZone: timeZone)
            return days < 0 ? nil : RelativeDate.countdownOf(daysToGo: days)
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
    /// server has them, rows in words of a real one's length
    public static let placeholder = NotificationsPage(
        lede: "Choose what you want to hear about.",
        rows: NotificationKind.allCases.map { Row(id: $0, line: "All 5 are running", title: "Stopped syncs") },
        words: Words(
            denied: Card(action: "Open Settings", line: "Turn them on there first.", title: "Off in iOS"),
            unasked: Card(action: "Turn on", line: "iOS asks you once.", title: "Not on yet")
        )
    )

    public static let screen = Screen<NotificationsPage>(key: "settings-notifications", path: "/api/app/me/notifications")
}

extension NotificationsPage.Row {
    private enum CodingKeys: String, CodingKey {
        case id, line, lineAt, on, picture, title
    }

    fileprivate init(id: NotificationKind, line: String, title: String) {
        self.id = id
        self.line = line
        self.title = title
        lineAt = nil
        on = true
        picture = nil
    }

    public init(from decoder: any Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        id = try container.decode(NotificationKind.self, forKey: .id)
        line = try container.decode(String.self, forKey: .line)
        // A day it can't word would leave "All of Tulsa King is out" on its own
        lineAt = try container.decodeIfPresent(Moment.self, forKey: .lineAt)
        on = try container.decode(Bool.self, forKey: .on)
        picture = container.section(Picture.self, forKey: .picture)
        title = try container.decode(String.self, forKey: .title)
    }
}

extension NotificationsPage.Row.Picture: Decodable {
    private enum CodingKeys: String, CodingKey {
        case ahead, behind, code, image, level, logos, next, state, type, username
    }

    private enum Kind: String, Decodable {
        case episode, finished, member, season, services
    }

    public init(from decoder: any Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        switch try container.decode(Kind.self, forKey: .type) {
        case .episode:
            self = .episode(
                image: try container.decode(String.self, forKey: .image),
                code: try container.decodeIfPresent(String.self, forKey: .code)
            )
        case .finished:
            self = .finished(
                next: try container.decodeIfPresent(NotificationsPage.Row.Progress.self, forKey: .next),
                behind: try container.decode([NotificationsPage.Row.Poster].self, forKey: .behind)
            )
        case .member:
            self = .member(
                username: try container.decodeIfPresent(String.self, forKey: .username),
                level: try container.decodeIfPresent(SeriesMe.TasteLevel.self, forKey: .level)
            )
        case .season:
            self = .season(
                image: try container.decode(String.self, forKey: .image),
                ahead: try container.decode(Bool.self, forKey: .ahead)
            )
        case .services:
            self = .services(
                try container.decode([NotificationsPage.Row.Service].self, forKey: .logos),
                try container.decode(NotificationsPage.Row.ServicesState.self, forKey: .state)
            )
        }
    }
}
