import Foundation

/// When an episode or scope was watched (mirrors `MarkWhenSchema` on the
/// server), or `restore`: Undo putting a record back as it was
/// (`RestoreWhenSchema`).
public enum MarkWhen: Sendable, Hashable, Encodable {
    case now
    case date(Int64)
    case unknown
    case release(tzOffsetMinutes: Int)
    case restore(RestoreWhen)

    /// Local timezone offset matching JS `Date#getTimezoneOffset()` (UTC minus local, in minutes).
    public static func localRelease(timeZone: TimeZone = .current) -> MarkWhen {
        .release(tzOffsetMinutes: -(timeZone.secondsFromGMT() / 60))
    }

    /// The toast's "when": "Just now", "Don’t remember", "Release dates", "Yesterday".
    public func label(now: Date = .now) -> String {
        switch self {
        case .now: "Just now"
        case .unknown: "Don’t remember"
        case .release: "Release dates"
        case let .date(ms): RelativeDate.when(Date(timeIntervalSince1970: Double(ms) / 1000), now: now, capital: true)
        case let .restore(record):
            record.dateUnknown
                ? "Don’t remember"
                : RelativeDate.when(Date(timeIntervalSince1970: Double(record.watchedAt) / 1000), now: now, capital: true)
        }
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
        case let .restore(record):
            try record.encode(to: encoder)
        }
    }
}

/// A watch record as it was, for Undo (`RestoreWhenSchema`): the server writes
/// it back with its own date and where it came from, never as new watching.
/// The app's answers carry no import id or provider, so those can't return.
public struct RestoreWhen: Sendable, Hashable, Encodable {
    /// The server's cap on a stored runtime (`MAX_EPISODE_RUNTIME`).
    static let maxRuntime = 1440

    public var watchedAt: Int64
    public var dateUnknown: Bool
    /// The `WatchSource` wire value ("netflix-sync", "plex", "csv"); nil when
    /// marked here or unnamed.
    public var source: String?
    /// The record's minutes, so an episode TMDB no longer lists comes back with them.
    public var runtime: Int?

    public init(watchedAt: Int64, dateUnknown: Bool = false, source: String? = nil, runtime: Int? = nil) {
        self.watchedAt = watchedAt
        self.dateUnknown = dateUnknown
        self.source = source
        self.runtime = runtime
    }

    /// The provider the server keeps on a restore (it stores none it doesn't
    /// know). Only Plex's is certain from the answer: its source names it.
    var provider: String? {
        source == "plex" ? "Plex" : nil
    }

    private enum CodingKeys: String, CodingKey {
        case dateUnknown, kind, provider, runtime, source, watchedAt
    }

    public func encode(to encoder: any Encoder) throws {
        var c = encoder.container(keyedBy: CodingKeys.self)
        try c.encode("restore", forKey: .kind)
        try c.encode(watchedAt, forKey: .watchedAt)
        // `dateUnknown` is `literal(true)` on the server: never send false.
        if dateUnknown { try c.encode(true, forKey: .dateUnknown) }
        if let source { try c.encode(source, forKey: .source) }
        if let provider { try c.encode(provider, forKey: .provider) }
        if let runtime, runtime > 0 { try c.encode(min(runtime, Self.maxRuntime), forKey: .runtime) }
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

    public enum Nullable<T: Sendable & Equatable & Encodable>: Sendable, Equatable {
        case unchanged
        case null
        case some(T)
    }

    public struct PrefsPatch: Sendable, Equatable, Encodable {
        public var firstTrackingAnswered: Bool?
        public var neverAskBefore: Bool?
        public var paused: Nullable<String> = .unchanged
        public var skip: [String]?
        public var unskip: [String]?
        public var waitSeason: Nullable<Int> = .unchanged

        public init(
            firstTrackingAnswered: Bool? = nil,
            neverAskBefore: Bool? = nil,
            paused: Nullable<String> = .unchanged,
            skip: [String]? = nil,
            unskip: [String]? = nil,
            waitSeason: Nullable<Int> = .unchanged
        ) {
            self.firstTrackingAnswered = firstTrackingAnswered
            self.neverAskBefore = neverAskBefore
            self.paused = paused
            self.skip = skip
            self.unskip = unskip
            self.waitSeason = waitSeason
        }

        private enum CodingKeys: String, CodingKey {
            case firstTrackingAnswered
            case neverAskBefore
            case paused
            case skip
            case unskip
            case waitSeason
        }

        public func encode(to encoder: any Encoder) throws {
            var c = encoder.container(keyedBy: CodingKeys.self)
            if let firstTrackingAnswered { try c.encode(firstTrackingAnswered, forKey: .firstTrackingAnswered) }
            if let neverAskBefore { try c.encode(neverAskBefore, forKey: .neverAskBefore) }
            switch paused {
            case .unchanged: break
            case .null: try c.encodeNil(forKey: .paused)
            case let .some(v): try c.encode(v, forKey: .paused)
            }
            if let skip { try c.encode(skip, forKey: .skip) }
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
