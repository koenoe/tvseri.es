import Foundation

/// `GET /api/app/welcome/history`: the welcome's connect step ("Bring in
/// the rest"), the web's `HistoryChromiumPanel` in one answer: the
/// member's services that sync by themselves, in Your services' order and
/// never reranked, each the Settings card; Plex's card; the series brought
/// in. Read when the step shows and after each of its writes.
public struct WelcomeHistory: Decodable, Sendable, Equatable {
    /// "Brought in · {n}", filled, and its posters, newest first
    public struct BroughtIn: Decodable, Sendable, Equatable {
        public struct Tile: Decodable, Sendable, Equatable, Identifiable {
            public let poster: String?
            public let seriesId: Int
            public let title: String

            public var id: Int { seriesId }
        }

        public let tiles: [Tile]
        public let title: String
    }

    /// Fold the cards past `shown`
    public struct Expand: Decodable, Sendable, Equatable {
        public let fewer: String
        public let more: String
    }

    public struct Words: Decodable, Sendable, Equatable {
        public let done: String
        public let unreachable: String
    }

    public let broughtIn: BroughtIn
    public let cards: [ConnectionCard]
    /// The step needs nothing more (a service or Plex connected now or
    /// once, or setup closed for good): Done in place of Finish without
    /// connecting
    public let done: Bool
    public let expand: Expand?
    /// The headings; the streaming group has no order line here
    public let groups: ConnectedApps.Groups
    public let howItWorks: HowItWorks
    /// The card that opens on its own: one just linked, waiting for its
    /// first sync. Settings' `opens` differs on purpose: this step
    /// connects, it doesn't repair
    public let opens: String?
    public var plex: PlexCard?
    /// Cards shown before More
    public let shown: Int
    /// The member's services that can't connect yet, worded
    public let unconnectable: String?
    public let words: Words

    public static let screen = Screen<WelcomeHistory>(key: "welcome-history", path: "/api/app/welcome/history")
}

extension AppModel {
    public func loadWelcomeHistory(joining: Bool = true) async throws(LoadError) -> WelcomeHistory {
        try await load(WelcomeHistory.screen, joining: joining)
    }
}
