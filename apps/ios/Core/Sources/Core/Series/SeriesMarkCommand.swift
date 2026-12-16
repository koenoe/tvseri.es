import Foundation

/// When an episode or scope was watched (mirrors `MarkWhenSchema` on the
/// server), or `restore`: Undo putting a record back as it was
/// (`RestoreWhenSchema`).
public enum MarkWhen: Sendable, Hashable, Codable {
    case now
    case date(Int64)
    case unknown
    case release(tzOffsetMinutes: Int)
    case restore(RestoreWhen)

    /// Local timezone offset matching JS `Date#getTimezoneOffset()` (UTC minus local, in minutes).
    public static func localRelease(timeZone: TimeZone = .current) -> MarkWhen {
        .release(tzOffsetMinutes: -(timeZone.secondsFromGMT() / 60))
    }

    private enum CodingKeys: String, CodingKey {
        case kind
        case watchedAt
        case tzOffsetMinutes
    }

    public init(from decoder: any Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        switch try c.decode(String.self, forKey: .kind) {
        case "now": self = .now
        case "date": self = .date(try c.decode(Int64.self, forKey: .watchedAt))
        case "unknown": self = .unknown
        case "release": self = .release(tzOffsetMinutes: try c.decode(Int.self, forKey: .tzOffsetMinutes))
        case "restore": self = .restore(try RestoreWhen(from: decoder))
        case let kind:
            throw DecodingError.dataCorruptedError(forKey: .kind, in: c, debugDescription: "unknown when \(kind)")
        }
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

/// A watch record as it was, for Undo (`RestoreWhenSchema`). The server builds
/// it from the full record (`restoreOf`) and the app posts it back untouched:
/// the import id, sync tag and provider never reach the app any other way.
public struct RestoreWhen: Sendable, Hashable, Codable {
    public var watchedAt: Int64
    public var dateUnknown: Bool
    /// The `WatchSource` wire value ("netflix-sync", "plex", "here").
    public var source: String?
    public var runtime: Int?
    public var provider: String?
    /// An import's id or a sync's tag: the restored mark rejoins it.
    public var importId: String?

    public init(
        watchedAt: Int64,
        dateUnknown: Bool = false,
        source: String? = nil,
        runtime: Int? = nil,
        provider: String? = nil,
        importId: String? = nil
    ) {
        self.watchedAt = watchedAt
        self.dateUnknown = dateUnknown
        self.source = source
        self.runtime = runtime
        self.provider = provider
        self.importId = importId
    }

    private enum CodingKeys: String, CodingKey {
        case dateUnknown, importId, kind, provider, runtime, source, watchedAt
    }

    public init(from decoder: any Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        watchedAt = try c.decode(Int64.self, forKey: .watchedAt)
        dateUnknown = try c.decodeIfPresent(Bool.self, forKey: .dateUnknown) ?? false
        source = try c.decodeIfPresent(String.self, forKey: .source)
        runtime = try c.decodeIfPresent(Int.self, forKey: .runtime)
        provider = try c.decodeIfPresent(String.self, forKey: .provider)
        importId = try c.decodeIfPresent(String.self, forKey: .importId)
    }

    public func encode(to encoder: any Encoder) throws {
        var c = encoder.container(keyedBy: CodingKeys.self)
        try c.encode("restore", forKey: .kind)
        try c.encode(watchedAt, forKey: .watchedAt)
        // `dateUnknown` is `literal(true)` on the server: never send false.
        if dateUnknown { try c.encode(true, forKey: .dateUnknown) }
        try c.encodeIfPresent(source, forKey: .source)
        try c.encodeIfPresent(runtime, forKey: .runtime)
        try c.encodeIfPresent(provider, forKey: .provider)
        try c.encodeIfPresent(importId, forKey: .importId)
    }
}

/// Scope-level date choices (no per-episode `release` on `mark-scope`).
public enum ScopeMarkWhen: Sendable, Equatable, Codable {
    case now
    case date(Int64)
    case unknown

    private enum CodingKeys: String, CodingKey {
        case kind
        case watchedAt
    }

    public init(from decoder: any Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        switch try c.decode(String.self, forKey: .kind) {
        case "now": self = .now
        case "date": self = .date(try c.decode(Int64.self, forKey: .watchedAt))
        case "unknown": self = .unknown
        case let kind:
            throw DecodingError.dataCorruptedError(forKey: .kind, in: c, debugDescription: "unknown scope when \(kind)")
        }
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

/// One write command sent to `POST /api/app/series/:id/marks`. Decodable
/// too: an answer's Undo is a list of them, posted back as they came.
public enum SeriesMarkCommand: Sendable, Equatable, Codable {
    public enum ListKind: String, Sendable, Equatable, Codable {
        case favorites
        case watchlist
    }

    public struct EpisodeMarkItem: Sendable, Equatable, Codable {
        public var seasonNumber: Int
        public var episodeNumber: Int
        public var when: MarkWhen

        public init(ref: Episode.Ref, when: MarkWhen) {
            seasonNumber = ref.seasonNumber
            episodeNumber = ref.episodeNumber
            self.when = when
        }

        public var ref: Episode.Ref {
            Episode.Ref(seasonNumber: seasonNumber, episodeNumber: episodeNumber)
        }
    }

    public enum Nullable<T: Sendable & Equatable & Codable>: Sendable, Equatable {
        case unchanged
        case null
        case some(T)
    }

    public struct PrefsPatch: Sendable, Equatable, Codable {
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

        public init(from decoder: any Decoder) throws {
            let c = try decoder.container(keyedBy: CodingKeys.self)
            firstTrackingAnswered = try c.decodeIfPresent(Bool.self, forKey: .firstTrackingAnswered)
            neverAskBefore = try c.decodeIfPresent(Bool.self, forKey: .neverAskBefore)
            paused = try Self.nullable(c, .paused)
            skip = try c.decodeIfPresent([String].self, forKey: .skip)
            unskip = try c.decodeIfPresent([String].self, forKey: .unskip)
            waitSeason = try Self.nullable(c, .waitSeason)
        }

        /// A key left out leaves the pref as it is; `null` clears it.
        private static func nullable<T: Decodable>(_ c: KeyedDecodingContainer<CodingKeys>, _ key: CodingKeys) throws -> Nullable<T> {
            guard c.contains(key) else { return .unchanged }
            if try c.decodeNil(forKey: key) { return .null }
            return .some(try c.decode(T.self, forKey: key))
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
    /// Watched's stop (the welcome): every aired regular episode up to
    /// `upTo` marked undated, every one after unmarked, then Stopped, in
    /// one write the server orders (`stop-at`).
    case stopAt(Episode.Ref)

    enum CodingKeys: String, CodingKey {
        case episodes
        case kind
        case list
        case patch
        case seasonNumber
        case upTo
        case value
        case when
    }

    public init(from decoder: any Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        switch try c.decode(String.self, forKey: .kind) {
        case "mark-episodes":
            self = .markEpisodes(try c.decode([EpisodeMarkItem].self, forKey: .episodes))
        case "unmark-episodes":
            self = .unmarkEpisodes(try c.decode([Episode.Ref].self, forKey: .episodes))
        case "mark-scope":
            self = .markScope(
                seasonNumber: try c.decodeIfPresent(Int.self, forKey: .seasonNumber),
                when: try c.decode(ScopeMarkWhen.self, forKey: .when)
            )
        case "unmark-scope":
            self = .unmarkScope(seasonNumber: try c.decodeIfPresent(Int.self, forKey: .seasonNumber))
        case "mark-next":
            self = .markNext
        case "set-in-list":
            self = .setInList(list: try c.decode(ListKind.self, forKey: .list), value: try c.decode(Bool.self, forKey: .value))
        case "prefs":
            self = .prefs(try c.decode(PrefsPatch.self, forKey: .patch))
        case "stop-at":
            self = .stopAt(try c.decode(Episode.Ref.self, forKey: .upTo))
        case let kind:
            throw DecodingError.dataCorruptedError(forKey: .kind, in: c, debugDescription: "unknown command \(kind)")
        }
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
        case let .stopAt(ref):
            try c.encode("stop-at", forKey: .kind)
            try c.encode(ref, forKey: .upTo)
        }
    }

    /// The episodes it names, for the double-tap guard and the seasons it touches.
    public var refs: [Episode.Ref] {
        switch self {
        case let .markEpisodes(items): items.map(\.ref)
        case let .unmarkEpisodes(refs): refs
        case let .prefs(patch): ((patch.skip ?? []) + (patch.unskip ?? [])).compactMap(Episode.Ref.init(code:))
        case .markScope, .unmarkScope, .markNext, .setInList, .stopAt: []
        }
    }

    /// Marks episodes watched.
    public var marksWatched: Bool {
        switch self {
        case .markEpisodes, .markNext, .markScope: true
        default: false
        }
    }

    /// Puts the series on Stopped: the stop pref, or Watched's stop.
    public var stops: Bool {
        switch self {
        case .stopAt: true
        case let .prefs(patch): patch.paused == .some("stop")
        default: false
        }
    }

    /// A whole-series or whole-season press: one runs at a time on a page.
    public var isScope: Bool {
        switch self {
        case .markScope, .unmarkScope, .stopAt: true
        default: false
        }
    }
}

/// The button a command came from, by the web's names for its marking
/// presses (`lib/marking/commands`): the server words the toast as the web
/// does for that press (`AppSeriesMarkInputSchema`'s `via`).
public enum MarkVia: Sendable, Equatable, Encodable {
    /// The date picker's answer a mark used (`WhenChoice`).
    public enum When: String, Sendable, Equatable, Encodable {
        case now, yesterday, weekend, release, unknown, day
    }

    /// Seen it: "Marked Severance as seen".
    case markSeen
    /// Mark next: the code alone, no episode title.
    case markNext
    /// "Mark the N before too": "Marked The 3 before · Just now".
    case beforeToo
    /// I'm up to…: "Marked up to S03E05 · Yesterday · unmarked …".
    /// `omitWhen` from a press that offers no date (the welcome): the
    /// server leaves the date words out ("Marked up to S03E05").
    case markUpTo(Episode.Ref, when: When, omitWhen: Bool = false)
    /// A picker answer, naming a season or the whole series when the press did.
    case markEpisodes(when: When, seasonNumber: Int? = nil, wholeSeries: Bool = false)

    private enum CodingKeys: String, CodingKey {
        case press, upTo, when, omitWhen, seasonNumber, wholeSeries
    }

    public func encode(to encoder: any Encoder) throws {
        var c = encoder.container(keyedBy: CodingKeys.self)
        switch self {
        case .markSeen:
            try c.encode("markSeen", forKey: .press)
        case .markNext:
            try c.encode("markNext", forKey: .press)
        case .beforeToo:
            try c.encode("beforeToo", forKey: .press)
        case let .markUpTo(ref, when, omitWhen):
            try c.encode("markUpTo", forKey: .press)
            try c.encode(ref, forKey: .upTo)
            try c.encode(when, forKey: .when)
            if omitWhen { try c.encode(true, forKey: .omitWhen) }
        case let .markEpisodes(when, seasonNumber, wholeSeries):
            try c.encode("markEpisodes", forKey: .press)
            try c.encode(when, forKey: .when)
            try c.encodeIfPresent(seasonNumber, forKey: .seasonNumber)
            if wholeSeries { try c.encode(true, forKey: .wholeSeries) }
        }
    }
}

/// What a press posts: a command, and the button it came from.
public struct SeriesMarkInput: Sendable, Equatable, Encodable {
    public var command: SeriesMarkCommand
    public var via: MarkVia?

    public init(_ command: SeriesMarkCommand, via: MarkVia? = nil) {
        self.command = command
        self.via = via
    }

    private enum CodingKeys: String, CodingKey {
        case via
    }

    public func encode(to encoder: any Encoder) throws {
        try command.encode(to: encoder)
        var c = encoder.container(keyedBy: CodingKeys.self)
        try c.encodeIfPresent(via, forKey: .via)
    }
}

extension Episode.Ref {
    /// "S02E05" read back.
    public init?(code: String) {
        let scanner = code.uppercased()
        guard scanner.hasPrefix("S"), let e = scanner.firstIndex(of: "E"),
              let season = Int(scanner[scanner.index(after: scanner.startIndex)..<e]),
              let episode = Int(scanner[scanner.index(after: e)...]) else { return nil }
        self.init(seasonNumber: season, episodeNumber: episode)
    }
}
