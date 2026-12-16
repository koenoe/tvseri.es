import Foundation

/// `GET /api/app/series/:id/me`: the signed-in member's state for one series —
/// progress bar, lists, Next up, Your circle, Remote key states and per-season
/// states, composed by the server from the web's rules.
public struct SeriesMe: Decodable, Sendable, Equatable {
    public struct Lists: Decodable, Sendable, Equatable {
        public var favourite: Bool
        public var watchlist: Bool

        public init(favourite: Bool, watchlist: Bool) {
            self.favourite = favourite
            self.watchlist = watchlist
        }
    }

    public enum FactKind: String, OpenEnum {
        case allOut
        case count
        case left
        case next
        case skipped
        case stopped
        case toWatch
        case waiting
        case watched
        case unknown
    }

    public struct Fact: Decodable, Sendable, Equatable {
        public var icon: Bool
        public var kind: FactKind
        public var short: String?
        public var text: String
    }

    public enum RunState: String, OpenEnum {
        case open
        case skipped
        case unaired
        case watched
        case unknown
    }

    public struct Run: Decodable, Sendable, Equatable {
        public var count: Int
        public var state: RunState
    }

    public struct Progress: Decodable, Sendable, Equatable {
        public var aired: Double
        public var airing: Bool
        public var facts: [Fact]
        public var label: String
        public var percent: String
        public var runs: [Run]
        public var share: Double
    }

    public enum SeasonTone: String, OpenEnum {
        case `default`
        case done
        case pink
        case unknown
    }

    public struct SeasonSegment: Decodable, Sendable, Equatable {
        public enum Kind: String, OpenEnum {
            case watched = "w"
            case noDate = "nd"
            case next = "nx"
            case unaired = "na"
            case skipped = "sk"
            case open = ""
            case unknown = "_unrecognised"
        }

        public var flex: Double
        public var kind: Kind

        public init(flex: Double, kind: Kind) {
            self.flex = flex
            self.kind = kind
        }
    }

    public struct SeasonState: Decodable, Sendable, Equatable {
        public var label: String
        public var number: Int
        public var segments: [SeasonSegment]
        public var state: String
        public var tone: SeasonTone

        private enum CodingKeys: String, CodingKey {
            case label, number, segments, state, tone
        }

        public init(
            label: String,
            number: Int,
            segments: [SeasonSegment] = [],
            state: String,
            tone: SeasonTone
        ) {
            self.label = label
            self.number = number
            self.segments = segments
            self.state = state
            self.tone = tone
        }

        public init(from decoder: any Decoder) throws {
            let c = try decoder.container(keyedBy: CodingKeys.self)
            label = try c.decode(String.self, forKey: .label)
            number = try c.decode(Int.self, forKey: .number)
            segments = try c.decodeIfPresent([SeasonSegment].self, forKey: .segments) ?? []
            state = try c.decode(String.self, forKey: .state)
            tone = try c.decode(SeasonTone.self, forKey: .tone)
        }
    }

    public enum TasteLevel: String, OpenEnum {
        case veryLow = "very-low"
        case low
        case medium
        case high
        case veryHigh = "very-high"
        case `super`
        case unknown

        public var filledDots: Int {
            switch self {
            case .veryLow: 1
            case .low: 2
            case .medium: 3
            case .high: 4
            case .veryHigh: 5
            case .super: 6
            case .unknown: 0
            }
        }

        public var label: String {
            switch self {
            case .veryLow: "Very low match"
            case .low: "Low match"
            case .medium: "Medium match"
            case .high: "High match"
            case .veryHigh: "Very high match"
            case .super: "Super match"
            case .unknown: "No level yet"
            }
        }
    }

    public enum CircleState: String, OpenEnum {
        case favourite
        case stopped
        case watching
        case upToDate = "up-to-date"
        case finished
        case wants
        case unknown

        public static let displayOrder: [CircleState] = [
            .favourite, .stopped, .watching, .upToDate, .finished, .wants,
        ]

        public var groupLabel: String {
            switch self {
            case .favourite: "Likes it"
            case .stopped: "Stopped"
            case .watching: "Watching"
            case .upToDate: "Up to date"
            case .finished: "Finished"
            case .wants: "Wants to watch"
            case .unknown: ""
            }
        }

        public var lineVerb: String {
            switch self {
            case .favourite: "likes it"
            case .stopped: "stopped it"
            case .watching: "is watching it"
            case .upToDate: "is up to date"
            case .finished: "finished it"
            case .wants: "wants to watch it"
            case .unknown: ""
            }
        }
    }

    public struct CirclePerson: Decodable, Sendable, Equatable, Identifiable {
        public struct Stopped: Decodable, Sendable, Equatable {
            public var after: Bool
            public var season: Int
        }

        public var id: String
        public var level: TasteLevel?
        public var sharedCount: Int
        /// "34 shared series", the count beside the level.
        public var sharedLine: String
        public var state: CircleState
        public var stopped: Stopped?
        public var username: String

        /// After a name on the compact line ("likes it", "stopped after S1").
        public var lineState: String {
            if state == .stopped, let stopped {
                return "stopped \(stopped.after ? "after" : "in") S\(stopped.season)"
            }
            return state.lineVerb
        }

        /// In the Circle sheet row ("Likes it", "Stopped in S2").
        public var sheetState: String {
            if state == .stopped, let stopped {
                return "Stopped \(stopped.after ? "after" : "in") S\(stopped.season)"
            }
            return state.groupLabel
        }
    }

    public struct Remote: Decodable, Sendable, Equatable {
        public struct NextKey: Decodable, Sendable, Equatable {
            public struct Estimate: Decodable, Sendable, Equatable {
                public var confidence: Series.NextSeason.Confidence
                public var spoken: String
                public var text: String
            }

            public var disabled: Bool
            public var episode: Episode.Ref?
            public var estimate: Estimate?
            public var label: String
            public var meta: String
            public var still: String?
        }

        public struct ToggleKey: Decodable, Sendable, Equatable {
            public var disabled: Bool
            public var label: String
            public var latched: Bool
            public var meta: String
        }

        public struct SnoozeKey: Decodable, Sendable, Equatable {
            public var disabled: Bool
            public var label: String
            public var latched: Bool
            public var meta: String
            public var snoozedUntil: Int64?
        }

        public struct WaitKey: Decodable, Sendable, Equatable {
            public var disabled: Bool
            public var finaleDate: String?
            public var label: String
            public var latched: Bool
            public var meta: String
            public var seasonNumber: Int
        }

        public var next: NextKey
        public var snooze: SnoozeKey
        public var stop: ToggleKey
        public var wait: WaitKey?
    }

    public var airedCount: Int
    public var allWatched: Bool
    public var askFirstTracking: Bool
    public var circle: [CirclePerson]
    public var lists: Lists
    public var neverAskBefore: Bool
    public var nextUp: Episode.Ref?
    public var progress: Progress
    public var provider: Series.Provider?
    public var remote: Remote
    public var season: Int
    public var seasons: [SeasonState]
    public var started: Bool
    public var watchedCount: Int

    /// Circle people with a state this build knows (skipping additive future states).
    public var knownCircle: [CirclePerson] {
        circle.filter { $0.state != .unknown }
    }

    /// Mirrors web's `nameCircle`: up to 2 named people (1 on phone, 2 wide),
    /// preferring people who like/watch/finished/stopped over "wants to watch".
    public func namedCircle(maxNamed: Int) -> (named: [CirclePerson], rest: Int) {
        let people = knownCircle
        guard !people.isEmpty else { return ([], 0) }
        let taste = people.filter { $0.state != .wants }
        let count = CircleRowHint.Row(people: people.count, taste: taste.count).naming(maxNamed: maxNamed)
        return (Array((taste.isEmpty ? people : taste).prefix(count.named)), count.rest)
    }

    /// Mirrors web's `circleGroups`: grouped by state in `displayOrder`.
    public var circleGroups: [(state: CircleState, label: String, people: [CirclePerson])] {
        let people = knownCircle
        return CircleState.displayOrder.compactMap { state in
            let matching = people.filter { $0.state == state }
            return matching.isEmpty ? nil : (state, state.groupLabel, matching)
        }
    }
}

extension Screen where Value == SeriesMe {
    public static func seriesMe(
        _ id: Int,
        region: String = Locale.appRegion
    ) -> Screen {
        let code = Locale.regionCode(region)
        return Screen(
            key: "series-\(id)-me-\(code)",
            path: "/api/app/series/\(id)/me",
            query: ["region": code]
        )
    }
}
