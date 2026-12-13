import Foundation

/// `GET /api/app/me/connections`: Settings' Connected apps, decided and worded
/// by the server as the web's page draws it (`ServiceCards`, each
/// `ServicePanel`). The app adds what only it knows: its Connect opens the
/// service's sign-in itself, and every moment, on its own clock.
public struct ConnectedApps: Decodable, Sendable, Equatable {
    public let lede: String
    /// Where "More you can connect" starts: the first card under it; the count when nothing is
    public let more: Int
    public let cards: [ConnectionCard]
    /// The Settings row's line: "Netflix connected", "BBC iPlayer signed out"
    public let summary: String
    /// The service whose card opens on arrival when no link asked for one:
    /// the first the viewer has to act on (the web's `appNeedingYou`); nil
    /// when none
    public let needingYou: String?

    /// A page of these cards (a skeleton's stand-in, a test's).
    public init(lede: String, more: Int, cards: [ConnectionCard], summary: String, needingYou: String? = nil) {
        self.lede = lede
        self.more = more
        self.cards = cards
        self.summary = summary
        self.needingYou = needingYou
    }

    public init(from decoder: any Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        lede = try c.decode(String.self, forKey: .lede)
        more = try c.decode(Int.self, forKey: .more)
        // A card this build can't read is left out, never the page; a page
        // that lost every card fails, so the section shows its failed state
        // rather than "nothing to connect"
        cards = try c.lossyList([ConnectionCard].self, forKey: .services)
        summary = try c.decode(String.self, forKey: .summary)
        needingYou = try c.decodeIfPresent(String.self, forKey: .needingYou)
    }

    private enum CodingKeys: String, CodingKey {
        case lede, more, needingYou, services, summary
    }
}

/// One service's card. Its state, pill and lines are the server's; a value
/// this build doesn't know decodes as `unknown` and draws as the nearest
/// state it does know.
public struct ConnectionCard: Decodable, Sendable, Equatable, Identifiable {
    /// What the card shows.
    public enum State: String, OpenEnum, Sendable {
        case notConnected = "none"
        /// Linked and syncing as it should
        case live = "on"
        case signedOut = "signed-out"
        /// Linked, waiting for its first sync
        case waiting = "wait"
        case unknown
    }

    /// The status line's mark: a plain ring, the brand's dot, a dashed one
    public enum Mark: String, OpenEnum, Sendable {
        case plain = "none"
        case receiving
        case waiting = "wait"
        case unknown
    }

    /// A closed card's pill
    public enum Pill: String, OpenEnum, Sendable {
        case connected
        case needsYou = "needs-you"
        case syncStopped = "sync-stopped"
        case unknown
    }

    /// The newest entry in the profile's history
    public struct Latest: Decodable, Sendable, Equatable {
        public var episodeTitle: String?
        public var title: String
        /// Epoch ms
        public var watchedAt: Double
    }

    /// A sync run as the card reads it
    public struct Sync: Decodable, Sendable, Equatable {
        /// Epoch ms: when the run was asked for. Its first minute polls faster
        public var requestedAt: Double
        /// Queued or running and not stalled: the card keeps reading the status
        public var syncing: Bool
    }

    /// The sync row's line, as the web's `syncLine` words it
    public struct SyncLine: Decodable, Sendable, Equatable {
        public struct Count: Decodable, Sendable, Equatable {
            /// None is named
            public var count: Int?
            public var words: String
        }

        /// The line's first words; nil when the counts lead
        public var lead: String?
        public var counts: [Count]

        public init(lead: String?, counts: [Count] = []) {
            self.lead = lead
            self.counts = counts
        }

        /// The line as one text: its lead, then each count ("37 new episodes · 1,203 already watched")
        public var text: String {
            let parts: [String] = [lead].compactMap(\.self) + counts.map { count in
                guard let number = count.count else { return count.words }
                return "\(ConnectionCard.grouped(number)) \(count.words)"
            }
            return parts.joined(separator: " · ")
        }
    }

    /// A count as the web's `en-GB` writes it: "5,341"
    static func grouped(_ number: Int) -> String {
        number.formatted(.number.locale(Locale(identifier: "en_GB")))
    }

    public var id: String
    /// A manual-sync service: when it may sync again (epoch ms); nil when it may now
    public var againAt: Double?
    /// A first sync not yet started: How far back is asked before Sync now
    public var asksScope: Bool
    public var connected: Bool
    public var mark: Mark
    /// How far back's line for Everything, where the history isn't one list
    public var everything: String?
    public var lastSyncedAt: Double?
    public var latest: Latest?
    /// TMDB's logo, as Settings' services carry it
    public var logo: String
    /// Syncs only at Sync now (Disney+): its sign-in is read again each time
    public var manualSync: Bool
    public var name: String
    /// Nil for a service whose reader stores no profile
    public var profileName: String?
    public var profileTitle: String?
    /// The reconnect block, once the service signed the session out
    public var reconnect: String
    /// Before the first sync on a link made again: where the last one reached
    public var resumeFrom: Double?
    /// How far back's quick days and lines, as the server hands them over
    /// while a first sync is yet to start (`asksScope`); nil otherwise
    public var scope: SinceScope?
    /// Where the member signs in: "netflix.com"
    public var site: String
    public var state: State
    /// Epoch ms of the last sync, while the card is live
    public var statusAt: Double?
    /// White while it syncs as it should; quiet otherwise
    public var statusStrong: Bool
    /// The status line's words; a moment follows them when `statusAt` is set
    public var statusText: String
    /// The setup steps while not connected
    public var steps: [String]
    /// The last run stopped: the status line and the pill say so together
    public var stopped: Bool
    public var sync: Sync?
    public var syncLine: SyncLine
    /// Sync now shows: the first sync, or any of a manual-sync service's
    public var syncNow: Bool
    /// Open entries in the review list, with those the last sync couldn't keep
    public var toReview: Int
    public var total: Int?

    public init(from decoder: any Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        id = try c.decode(String.self, forKey: .id)
        name = try c.decode(String.self, forKey: .name)
        state = try c.decode(State.self, forKey: .state)
        againAt = c.section(Double.self, forKey: .againAt) ?? nil
        asksScope = c.section(Bool.self, forKey: .asksScope) ?? false
        connected = c.section(Bool.self, forKey: .connected) ?? (state != .notConnected)
        mark = c.section(Mark.self, forKey: .dot) ?? .plain
        everything = c.section(String.self, forKey: .everything) ?? nil
        lastSyncedAt = c.section(Double.self, forKey: .lastSyncedAt) ?? nil
        latest = c.section(Latest.self, forKey: .latest) ?? nil
        logo = c.section(String.self, forKey: .logo) ?? ""
        manualSync = c.section(Bool.self, forKey: .manualSync) ?? false
        profileName = c.section(String.self, forKey: .profileName) ?? nil
        profileTitle = c.section(String.self, forKey: .profileTitle) ?? nil
        reconnect = c.section(String.self, forKey: .reconnect) ?? ""
        resumeFrom = c.section(Double.self, forKey: .resumeFrom) ?? nil
        scope = c.section(SinceScope.self, forKey: .scope) ?? nil
        site = c.section(String.self, forKey: .site) ?? ""
        statusAt = c.section(Double.self, forKey: .statusAt) ?? nil
        statusStrong = c.section(Bool.self, forKey: .statusStrong) ?? false
        statusText = c.section(String.self, forKey: .statusText) ?? ""
        steps = c.lossySection([String].self, forKey: .steps) ?? []
        stopped = c.section(Bool.self, forKey: .stopped) ?? false
        sync = c.section(Sync.self, forKey: .sync) ?? nil
        syncLine = c.section(SyncLine.self, forKey: .syncLine) ?? SyncLine(lead: nil)
        syncNow = c.section(Bool.self, forKey: .syncNow) ?? false
        toReview = c.section(Int.self, forKey: .toReview) ?? 0
        total = c.section(Int.self, forKey: .total) ?? nil
        // The pill comes and goes with the state: a later server's word for it
        // has no place here, so it is nothing rather than an unknown label
        pill = c.section(Pill.self, forKey: .pill).flatMap { $0 == .unknown ? nil : $0 }
    }

    /// A closed card's pill: nil when none
    public var pill: Pill?

    /// A stand-in card, closed and empty of its own facts: what a skeleton
    /// draws before the page's answer.
    public init(id: String, name: String) {
        self.init(id: id, name: name, state: .notConnected, site: "", logo: "", statusText: "Not connected")
    }

    private init(id: String, name: String, state: State, site: String, logo: String, statusText: String) {
        self.id = id
        self.name = name
        self.state = state
        self.site = site
        self.logo = logo
        self.statusText = statusText
        againAt = nil
        asksScope = false
        connected = false
        mark = .plain
        everything = nil
        lastSyncedAt = nil
        latest = nil
        manualSync = false
        profileName = nil
        profileTitle = nil
        reconnect = ""
        resumeFrom = nil
        scope = nil
        statusAt = nil
        statusStrong = false
        steps = []
        stopped = false
        sync = nil
        syncLine = SyncLine(lead: nil)
        syncNow = false
        toReview = 0
        total = nil
        pill = nil
    }

    private enum CodingKeys: String, CodingKey {
        case againAt, asksScope, connected, dot, everything, id, lastSyncedAt, latest, logo, manualSync, name
        case pill, profileName, profileTitle, reconnect, resumeFrom, scope, site, state, statusAt, statusStrong, statusText
        case steps, stopped, sync, syncLine, syncNow, toReview, total
    }
}

extension ConnectionCard.State {
    /// The one drawn where a state this build doesn't know arrives: linked,
    /// as it should be (a card is never "Not connected" unless it says so)
    public var drawn: ConnectionCard.State {
        self == .unknown ? .live : self
    }
}

extension ConnectionCard {
    /// Colour means data is flowing (the web's `appSurface`): a live card is
    /// the brand-tinted panel, any other the neutral one with its brand edge
    public var isLive: Bool { state.drawn == .live }

    /// The reconnect block leads the body: the service signed the session out
    public var reconnecting: Bool { state.drawn == .signedOut }

    /// Sync now is offered: never signed out (Connect again leads; with no
    /// session to read, the server's could only fail)
    public var offersSyncNow: Bool { syncNow && !reconnecting }

    /// The sync row's profile line: "Robin · 5,341 episodes in its history"
    public var profileLine: String {
        [
            profileName ?? "Your profile",
            total.map { "\(ConnectionCard.grouped($0)) episodes in its history" },
        ].compactMap(\.self).joined(separator: " · ")
    }

    /// The app has no review list: the count shows, and leads to the web
    public var reviewHref: String { "/settings/connected-apps?app=\(id)" }
}

extension ConnectedApps {
    /// The card that opens on arrival (the web's `loadOpenApp`): the one a
    /// link asked for (`asked`, when the page holds it), else the server's
    /// `needingYou`, when the page holds it. Nil when nothing does: every
    /// card then starts closed, so the page never moves as it loads.
    public func cardToOpen(asked: String?) -> String? {
        if let asked, cards.contains(where: { $0.id == asked }) { return asked }
        return needingYou.flatMap { id in cards.contains { $0.id == id } ? id : nil }
    }
}
