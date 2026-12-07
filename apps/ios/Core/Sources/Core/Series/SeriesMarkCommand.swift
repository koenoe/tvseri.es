import Foundation

/// When an episode or scope was watched (mirrors `MarkWhenSchema` on the server).
public enum MarkWhen: Sendable, Equatable, Encodable {
    case now
    case date(Int64)
    case unknown
    case release(tzOffsetMinutes: Int)

    /// Local timezone offset matching JS `Date#getTimezoneOffset()` (UTC minus local, in minutes).
    public static func localRelease(timeZone: TimeZone = .current) -> MarkWhen {
        .release(tzOffsetMinutes: -(timeZone.secondsFromGMT() / 60))
    }

    private enum CodingKeys: String, CodingKey {
        case kind
        case watchedAt
        case tzOffsetMinutes
    }

    public func encode(to encoder: any Encoder) throws {
        var container = encoder.container(keyedBy: CodingKeys.self)
        switch self {
        case .now:
            try container.encode("now", forKey: .kind)
        case let .date(ms):
            try container.encode("date", forKey: .kind)
            try container.encode(ms, forKey: .watchedAt)
        case .unknown:
            try container.encode("unknown", forKey: .kind)
        case let .release(offset):
            try container.encode("release", forKey: .kind)
            try container.encode(offset, forKey: .tzOffsetMinutes)
        }
    }
}

/// Scope-level date choices (no per-episode `release` on `mark-scope`).
public enum ScopeMarkWhen: Sendable, Equatable, Encodable {
    case now
    case date(Int64)
    case unknown

    private enum CodingKeys: String, CodingKey {
        case kind
        case watchedAt
    }

    public func encode(to encoder: any Encoder) throws {
        var container = encoder.container(keyedBy: CodingKeys.self)
        switch self {
        case .now:
            try container.encode("now", forKey: .kind)
        case let .date(ms):
            try container.encode("date", forKey: .kind)
            try container.encode(ms, forKey: .watchedAt)
        case .unknown:
            try container.encode("unknown", forKey: .kind)
        }
    }
}

/// One write command sent to `POST /api/app/series/:id/marks`.
public enum SeriesMarkCommand: Sendable, Equatable, Encodable {
    public enum ListKind: String, Sendable, Equatable, Encodable {
        case favorites
        case watchlist
    }

    public struct EpisodeMarkItem: Sendable, Equatable, Encodable {
        public var seasonNumber: Int
        public var episodeNumber: Int
        public var when: MarkWhen

        public init(ref: Episode.Ref, when: MarkWhen) {
            seasonNumber = ref.seasonNumber
            episodeNumber = ref.episodeNumber
            self.when = when
        }
    }

    public struct WaitSeasonValue: Sendable, Equatable, Encodable {
        public var finaleDate: String?
        public var season: Int

        public init(season: Int, finaleDate: String?) {
            self.season = season
            self.finaleDate = finaleDate
        }
    }

    public enum Nullable<T: Sendable & Equatable & Encodable>: Sendable, Equatable {
        case unchanged
        case null
        case some(T)
    }

    public struct PrefsPatch: Sendable, Equatable, Encodable {
        public var firstTracking: String?
        public var neverAskBefore: Bool?
        public var paused: Nullable<String> = .unchanged
        public var skip: [String]?
        public var snoozedUntil: Nullable<Int64> = .unchanged
        public var unskip: [String]?
        public var waitSeason: Nullable<WaitSeasonValue> = .unchanged

        public init(
            firstTracking: String? = nil,
            neverAskBefore: Bool? = nil,
            paused: Nullable<String> = .unchanged,
            skip: [String]? = nil,
            snoozedUntil: Nullable<Int64> = .unchanged,
            unskip: [String]? = nil,
            waitSeason: Nullable<WaitSeasonValue> = .unchanged
        ) {
            self.firstTracking = firstTracking
            self.neverAskBefore = neverAskBefore
            self.paused = paused
            self.skip = skip
            self.snoozedUntil = snoozedUntil
            self.unskip = unskip
            self.waitSeason = waitSeason
        }

        private enum CodingKeys: String, CodingKey {
            case firstTracking
            case neverAskBefore
            case paused
            case skip
            case snoozedUntil
            case unskip
            case waitSeason
        }

        public func encode(to encoder: any Encoder) throws {
            var c = encoder.container(keyedBy: CodingKeys.self)
            if let firstTracking { try c.encode(firstTracking, forKey: .firstTracking) }
            if let neverAskBefore { try c.encode(neverAskBefore, forKey: .neverAskBefore) }
            switch paused {
            case .unchanged: break
            case .null: try c.encodeNil(forKey: .paused)
            case let .some(v): try c.encode(v, forKey: .paused)
            }
            if let skip { try c.encode(skip, forKey: .skip) }
            switch snoozedUntil {
            case .unchanged: break
            case .null: try c.encodeNil(forKey: .snoozedUntil)
            case let .some(v): try c.encode(v, forKey: .snoozedUntil)
            }
            if let unskip { try c.encode(unskip, forKey: .unskip) }
            switch waitSeason {
            case .unchanged: break
            case .null: try c.encodeNil(forKey: .waitSeason)
            case let .some(v): try c.encode(v, forKey: .waitSeason)
            }
        }
    }

    case markEpisodes([EpisodeMarkItem])
    case unmarkEpisodes([Episode.Ref])
    case markScope(seasonNumber: Int?, when: ScopeMarkWhen)
    case unmarkScope(seasonNumber: Int?)
    case markNext
    case setInList(list: ListKind, value: Bool)
    case prefs(PrefsPatch)

    private enum CodingKeys: String, CodingKey {
        case episodes
        case kind
        case list
        case patch
        case seasonNumber
        case value
        case when
    }

    public func encode(to encoder: any Encoder) throws {
        var c = encoder.container(keyedBy: CodingKeys.self)
        switch self {
        case let .markEpisodes(items):
            try c.encode("mark-episodes", forKey: .kind)
            try c.encode(items, forKey: .episodes)
        case let .unmarkEpisodes(refs):
            try c.encode("unmark-episodes", forKey: .kind)
            try c.encode(refs, forKey: .episodes)
        case let .markScope(seasonNumber, when):
            try c.encode("mark-scope", forKey: .kind)
            if let seasonNumber { try c.encode(seasonNumber, forKey: .seasonNumber) }
            try c.encode(when, forKey: .when)
        case let .unmarkScope(seasonNumber):
            try c.encode("unmark-scope", forKey: .kind)
            if let seasonNumber { try c.encode(seasonNumber, forKey: .seasonNumber) }
        case .markNext:
            try c.encode("mark-next", forKey: .kind)
        case let .setInList(list, value):
            try c.encode("set-in-list", forKey: .kind)
            try c.encode(list, forKey: .list)
            try c.encode(value, forKey: .value)
        case let .prefs(patch):
            try c.encode("prefs", forKey: .kind)
            try c.encode(patch, forKey: .patch)
        }
    }
}
