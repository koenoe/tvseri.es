import Core

/// What a list of Connected apps draws, from Settings' page or the
/// welcome's connect step: the same cards, Plex and words, each place's
/// own extras.
struct ConnectionsContent {
    enum Context {
        /// Settings' page: the order line, "More you can connect"
        case settings
        /// The welcome's step: cards past `shown` folded, the services
        /// that can't connect yet worded under them
        case welcome
    }

    struct Fold {
        let shown: Int
        let words: WelcomeHistory.Expand
    }

    let context: Context
    var cards: [ConnectionCard]
    let plex: PlexCard?
    let groups: ConnectedApps.Groups
    let howItWorks: HowItWorks
    let opens: String?
    let done: String
    let unreachable: String
    /// Settings: where "More you can connect" starts, and its words
    var more: Int?
    let moreTitle: String
    /// The welcome: cards shown before More
    let fold: Fold?
    let unconnectable: String?

    init(page: ConnectedApps) {
        context = .settings
        cards = page.cards
        plex = page.plex
        groups = page.groups
        howItWorks = page.howItWorks
        opens = page.opens
        done = page.words.done
        unreachable = page.words.unreachable
        more = page.more
        moreTitle = page.words.more
        fold = nil
        unconnectable = nil
    }

    /// The welcome's ghost: the stand-in answer's first cards, as many as
    /// the step shows before More
    static var welcomeGhost: ConnectionsContent {
        var ghost = ConnectionsContent(page: .placeholder)
        ghost.cards = Array(ghost.cards.prefix(3))
        ghost.more = nil
        return ghost
    }

    init(history: WelcomeHistory) {
        context = .welcome
        cards = history.cards
        plex = history.plex
        groups = history.groups
        howItWorks = history.howItWorks
        opens = history.opens
        done = history.words.done
        unreachable = history.words.unreachable
        more = nil
        moreTitle = ""
        fold = history.expand.map { Fold(shown: history.shown, words: $0) }
        unconnectable = history.unconnectable
    }
}
