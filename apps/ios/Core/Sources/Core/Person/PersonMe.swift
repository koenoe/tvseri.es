/// `GET /api/app/person/:id/me`: the viewer's part of a person page, the
/// watched line and the mark on each of the person's series. A failed read
/// is a failure, never "watched nothing".
public struct PersonMe: Decodable, Sendable, Equatable {
    public var credits: [Credit]
    /// nil when the viewer watched none of it: no line (the page keeps its
    /// space, as the web's `WatchedHole`, so nothing moves when it lands).
    public var watched: Watched?

    private enum CodingKeys: String, CodingKey { case credits, watched }

    public init(credits: [Credit], watched: Watched?) {
        self.credits = credits
        self.watched = watched
    }

    public init(from decoder: any Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        credits = c.lossySection([Credit].self, forKey: .credits) ?? []
        watched = c.section(Watched.self, forKey: .watched)
    }

    /// The mark on one series, nil when the viewer saw none of it.
    public func credit(_ seriesID: Int) -> Credit? {
        credits.first { $0.seriesId == seriesID }
    }

    /// "Watched **74 episodes**, 3 of 67 series".
    public struct Watched: Decodable, Sendable, Equatable {
        /// "74 episodes".
        public var episodes: String
        /// "3 of 67 series".
        public var series: String

        public init(episodes: String, series: String) {
            self.episodes = episodes
            self.series = series
        }

        /// The line's stand-in, drawn hidden to hold its space.
        public static let placeholder = Watched(episodes: "74 episodes", series: "3 of 67 series")
    }

    public struct Credit: Decodable, Sendable, Equatable {
        public var complete: Bool
        /// "62 of 62 watched": Career's caption.
        public var count: String
        /// The bar's runs cut at the watched share, lit then unlit, in % of
        /// the track.
        public var fill: [Piece]
        public var fraction: Double
        /// "Watched", or "10 of 20 watched": VoiceOver's, in a row.
        public var row: String
        public var seriesId: Int
        /// "Watched", or "10 of 20": the Series row's mark.
        public var short: String
        /// "62 of 62": Career's caption closed, where the bar leaves no room.
        public var tally: String
    }

    public struct Piece: Decodable, Sendable, Equatable, Hashable {
        public var end: Double
        public var lit: Bool
        public var start: Double
    }
}

extension Screen where Value == PersonMe {
    public static func personMe(_ id: Int) -> Screen {
        Screen(key: "person-\(id)-me", path: "/api/app/person/\(id)/me")
    }
}

/// `GET /api/app/person/:id/awards`: the awards sheet, loaded when opened.
public struct PersonAwards: Decodable, Sendable, Equatable {
    /// "34 wins, 53 nominations".
    public var counts: String
    public var nominated: [Award]
    /// "Bryan Cranston’s awards".
    public var title: String
    public var won: [Award]

    private enum CodingKeys: String, CodingKey { case counts, nominated, title, won }

    public init(from decoder: any Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        counts = c.section(String.self, forKey: .counts) ?? ""
        title = try c.decode(String.self, forKey: .title)
        won = try c.lossyList([Award].self, forKey: .won)
        nominated = try c.lossyList([Award].self, forKey: .nominated)
    }

    public struct Award: Decodable, Sendable, Equatable, Hashable {
        /// "Primetime Emmy Award for Outstanding Lead Actor in a Drama Series".
        public var award: String
        /// '' when the award names no work.
        public var work: String
        /// '' when it has no year.
        public var year: String
    }
}

extension Screen where Value == PersonAwards {
    public static func personAwards(_ id: Int) -> Screen {
        Screen(key: "person-\(id)-awards", path: "/api/app/person/\(id)/awards", access: .public)
    }
}

/// `GET /api/app/person/:id/self-credits`: "As himself", loaded when opened.
public struct PersonSelfCredits: Decodable, Sendable, Equatable {
    /// "As himself".
    public var label: String
    public var rows: [PersonPage.ShowRow]

    private enum CodingKeys: String, CodingKey { case label, rows }

    public init(from decoder: any Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        label = try c.decode(String.self, forKey: .label)
        rows = try c.lossyList([PersonPage.ShowRow].self, forKey: .rows)
    }
}

extension Screen where Value == PersonSelfCredits {
    public static func personSelfCredits(_ id: Int) -> Screen {
        Screen(key: "person-\(id)-self", path: "/api/app/person/\(id)/self-credits", access: .public)
    }
}
