import Foundation

/// What each profile's overview lanes held when it last loaded here, for one
/// signed-in member (the web's `persistLanesHint`): the placeholder is shaped
/// from it (`ProfileOverview.placeholder(owner:last:)`), so its blocks stand
/// in the lanes the answer's will. The app opens on the kept answer itself;
/// this is for when that one is gone (the system purged Caches, another region).
public struct ProfileLanesHint: MemberHint {
    public enum Lanes: Codable, Equatable, Sendable {
        case owner(Owner)
        case visitor(Visitor)
    }

    /// Rows per block, none for an empty one, and what decides a row's height.
    public struct Owner: Codable, Equatable, Sendable {
        /// A new profile's empty blocks have words of their own, which may wrap.
        var isDayZero: Bool
        var almostDone: Int
        /// The empty block's own line, which may wrap.
        var closestText: String?
        /// Per series: whether its next season has a line.
        var catchingUp: [Bool]
        var tickets: Int
        var later: Int
        /// Per series: a full season, a line taller than an episode.
        var outNow: [Bool]
        var nextComingUpText: String?
        var paused: Int
        /// The first ledger's episodes per season, nil when nothing is missing.
        var ledgerSeasons: Int?
        var ledgerHoles: Int
        /// The series its Next link names, a second line on a narrow lane.
        var ledgerNext: String?
    }

    public struct Visitor: Codable, Equatable, Sendable {
        var alsoWatching: Int
        /// Each series' facts, which wrap on a narrow lane.
        var bothWatch: [String]
        var sharedCount: Int
        var tasteSplit: Int
        /// Also watching's link stands only beside a series they watch now.
        var isWatching: Bool
    }

    struct Profile: Codable, Equatable, Sendable {
        let name: String
        let lanes: Lanes
    }

    public static let version = 2
    public static let defaultsKey = "tvseries.profileLanesHint"
    /// The latest profiles looked at, as the web keeps.
    static let kept = 20

    public var v: Int
    public var u: String
    var profiles: [Profile] = []

    public init(member: String) {
        v = Self.version
        u = member
    }

    public func lanes(of username: String) -> Lanes? {
        profiles.first { $0.name == username.handleKey }?.lanes
    }

    /// A profile's answer. One with a block that failed says nothing about
    /// what the profile has.
    public mutating func record(_ overview: ProfileOverview, username: String) {
        guard let lanes = Lanes(overview), lanes != self.lanes(of: username) else { return }
        let name = username.handleKey
        profiles.removeAll { $0.name == name }
        profiles = (profiles + [Profile(name: name, lanes: lanes)]).suffix(Self.kept)
    }
}

extension ProfileLanesHint.Lanes {
    /// More rows than any lane shows, so its Show all; the rest adds nothing.
    private static let most = 8

    init?(_ overview: ProfileOverview) {
        if let owner = overview.owner {
            guard let almostDone = owner.almostDone, let catchingUp = owner.catchingUp, let comingUp = owner.comingUp,
                  let outNow = owner.outNow, let paused = owner.paused, let ledger = owner.seasonLedger
            else { return nil }
            self = .owner(.init(
                isDayZero: overview.identity.isDayZero,
                almostDone: min(almostDone.items.count, Self.most),
                closestText: almostDone.closestText,
                catchingUp: catchingUp.items.prefix(Self.most).map { $0.runway != nil },
                tickets: min(comingUp.tickets.count, Self.most),
                later: min(comingUp.later.count, Self.most),
                outNow: outNow.items.prefix(Self.most).map { $0.kind == .seasonComplete },
                nextComingUpText: outNow.nextComingUpText,
                paused: min(paused.items.count, Self.most),
                ledgerSeasons: ledger.active?.seasons.count,
                ledgerHoles: min(ledger.active?.holes.count ?? 0, Self.most),
                ledgerNext: ledger.next(after: ledger.active?.seriesId)?.title
            ))
        } else if let visitor = overview.visitor {
            guard let alsoWatching = visitor.alsoWatching, let bothWatch = visitor.bothWatch, let tasteSplit = visitor.tasteSplit
            else { return nil }
            self = .visitor(.init(
                alsoWatching: min(alsoWatching.items.count, Self.most),
                bothWatch: bothWatch.items.prefix(Self.most).map(\.factsLine),
                sharedCount: bothWatch.sharedCount,
                tasteSplit: tasteSplit.items.count,
                isWatching: visitor.watchingNow != nil
            ))
        } else {
            return nil
        }
    }
}

extension ProfileOverview {
    /// The placeholder with the lanes this profile had here last, as a page
    /// draws it before the answer; without them, the busy profile's.
    public static func placeholder(owner: Bool, last: ProfileLanesHint.Lanes?) -> ProfileOverview {
        var overview = placeholder(owner: owner)
        switch last {
        case let .owner(lanes):
            overview.identity.isDayZero = lanes.isDayZero
            overview.owner?.shape(as: lanes)
        case let .visitor(lanes): overview.visitor?.shape(as: lanes)
        case nil: break
        }
        return overview
    }
}

extension ProfileOverview.Owner {
    fileprivate mutating func shape(as last: ProfileLanesHint.Owner) {
        almostDone?.items.repeatRows(last.almostDone) { $0.seriesId = $1 }
        almostDone?.closestText = last.closestText
        catchingUp?.items.repeatRows(last.catchingUp.count) { item, id in
            item.seriesId = id
        }
        for (index, hasRunway) in last.catchingUp.enumerated() where !hasRunway {
            catchingUp?.items[index].runway = nil
        }
        comingUp?.tickets.repeatRows(last.tickets) { $0.seriesId = $1 }
        comingUp?.later.repeatRows(last.later) { $0.seriesId = $1 }
        outNow?.items.repeatRows(last.outNow.count) { $0.seriesId = $1 }
        outNow?.nextComingUpText = last.nextComingUpText
        for (index, isSeason) in last.outNow.enumerated() where isSeason {
            outNow?.items[index].kind = .seasonComplete
            outNow?.items[index].footnote = "Placeholder"
        }
        paused?.items.repeatRows(last.paused) { $0.seriesId = $1 }
        if let seasons = last.ledgerSeasons {
            seasonLedger?.active?.seasons.repeatRows(seasons) { $0.season = $1 }
            seasonLedger?.active?.holes.repeatRows(last.ledgerHoles) { $0.episode = $1 }
        } else {
            seasonLedger?.active = nil
        }
        // The next one, and the one shown: the link steps round to the first.
        let shown = seasonLedger?.active?.seriesId ?? 0
        seasonLedger?.shows = last.ledgerNext.map { next in
            [.init(seriesId: -1_000_000, title: next), .init(seriesId: shown, title: "")]
        } ?? []
    }
}

extension ProfileOverview.Visitor {
    fileprivate mutating func shape(as last: ProfileLanesHint.Visitor) {
        alsoWatching?.items.repeatRows(last.alsoWatching) { $0.seriesId = $1 }
        bothWatch?.items.repeatRows(last.bothWatch.count) { $0.seriesId = $1 }
        for (index, facts) in last.bothWatch.enumerated() {
            bothWatch?.items[index].factsLine = facts
        }
        bothWatch?.sharedCount = last.sharedCount
        if !last.isWatching { watchingNow = nil }
        tasteSplit?.items.repeatRows(last.tasteSplit) { $0.genreSlug = "\($1)" }
    }
}

extension Array {
    /// The placeholder's rows, `count` of them: cut short, or taken again from
    /// the first, each under an id of its own.
    fileprivate mutating func repeatRows(_ count: Int, id: (inout Element, Int) -> Void) {
        guard !isEmpty else { return }
        let rows = self
        self = (0..<count).map { index in
            var row = rows[index % rows.count]
            if index >= rows.count { id(&row, -1_000_000 - index) }
            return row
        }
    }
}
