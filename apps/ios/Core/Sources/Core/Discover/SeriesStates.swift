import Foundation

/// `GET /api/app/me/series-states`: the viewer's state of each asked series,
/// for a landing's mark pair (the web's `MarkControl`). A state of a kind
/// this build doesn't know is skipped, and its series draws as before.
public struct SeriesStates: Decodable, Sendable, Equatable {
    public var states: [SeriesState]

    private enum CodingKeys: String, CodingKey { case states }

    public init(from decoder: any Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        states = try c.decode(Lossy<SeriesState>.self, forKey: .states).elements
    }

    public subscript(id: Int) -> SeriesState? {
        states.first { $0.seriesId == id }
    }
}

public struct SeriesState: Decodable, Sendable, Equatable {
    public enum Kind: String, Decodable, Sendable {
        case new, watchlist, watching, finished
        case upToDate = "up-to-date"
    }

    /// The one button's words, composed by the server ("Continue S01E04",
    /// "3 of 7"); nil draws the pair.
    public struct Face: Decodable, Sendable, Equatable {
        public var label: String
        public var fact: String?
    }

    public var seriesId: Int
    public var kind: Kind
    public var face: Face?
}

extension Screen where Value == SeriesStates {
    /// The server answers 1 to 60 ids; a landing asks for its own.
    public static let maxIds = 60

    public static func seriesStates(_ ids: [Int]) -> Screen {
        let list = ids.prefix(maxIds).map(String.init).joined(separator: ",")
        return Screen(key: "series-states-\(list)", path: "/api/app/me/series-states", query: ["ids": list], persists: false)
    }
}

/// What a landing's mark control draws: the pair, the filled "On
/// watchlist" (which removes it), or one link to the series.
public enum MarkControlState: Sendable, Equatable {
    case pair
    case onWatchlist
    case link(label: String, fact: String?, kind: SeriesState.Kind)

    /// What the device knows of a series: its place in the library, and
    /// whether that came from the series' own read or press (which wins
    /// over a landing's read, as the web's series view does).
    public struct Local: Sendable, Equatable {
        public enum Membership: Sendable, Equatable {
            case new, watchlist, started
            /// Nothing aired is left, and the server hasn't said whether the
            /// series is still running (`upToDate`) or over.
            case watched
            case upToDate
        }

        public var membership: Membership
        public var pressed: Bool
        /// The episode Continue opens, when the device knows it.
        public var next: Episode.Ref?

        public init(_ membership: Membership, pressed: Bool = false, next: Episode.Ref? = nil) {
            self.membership = membership
            self.pressed = pressed
            self.next = next
        }
    }

    /// The web's `liveControlState`: the server's state while the device
    /// agrees or knows nothing; the device's after its own press, or when
    /// only the lists differ (a watchlist change); the device's alone
    /// without a read (signed out, loading, a failed read).
    public static func drawn(_ server: SeriesState?, local: Local?, seasons: String) -> MarkControlState {
        guard let server else { return local.map { fromDevice($0, seasons: seasons) } ?? .pair }
        guard let local else { return fromServer(server) }
        let theirs = membership(of: server.kind)
        // The device's sets don't tell a running series from one that's over.
        if theirs == local.membership || (theirs == .upToDate && local.membership == .watched) {
            return fromServer(server)
        }
        let listOnly: Set<Local.Membership> = [.new, .watchlist]
        if local.pressed || (listOnly.contains(theirs) && listOnly.contains(local.membership)) {
            return fromDevice(local, seasons: seasons)
        }
        return fromServer(server)
    }

    private static func membership(of kind: SeriesState.Kind) -> Local.Membership {
        switch kind {
        case .new: .new
        case .watchlist: .watchlist
        case .watching: .started
        case .upToDate: .upToDate
        case .finished: .watched
        }
    }

    private static func fromServer(_ state: SeriesState) -> MarkControlState {
        guard let face = state.face else { return .pair }
        if state.kind == .watchlist { return .onWatchlist }
        return .link(label: face.label, fact: face.fact, kind: state.kind)
    }

    private static func fromDevice(_ local: Local, seasons: String) -> MarkControlState {
        switch local.membership {
        case .new: .pair
        case .watchlist: .onWatchlist
        case .started: .link(label: local.next.map { "Continue \($0.code)" } ?? "Continue", fact: nil, kind: .watching)
        case .upToDate: .link(label: "Up to date", fact: nil, kind: .upToDate)
        case .watched: .link(label: "Finished", fact: seasons.isEmpty ? nil : seasons, kind: .finished)
        }
    }
}

extension Landing {
    /// The series a landing draws a mark control for: the Spotlight's and a
    /// decade's cards, at most the server's 60.
    public var markedSeriesIds: [Int] {
        var ids: [Int] = []
        if let spotlight = hero.spotlight { ids.append(spotlight.id) }
        for section in sections {
            for item in section.landscape where !ids.contains(item.id) {
                ids.append(item.id)
            }
        }
        return Array(ids.prefix(Screen<SeriesStates>.maxIds))
    }
}
