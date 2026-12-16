import Foundation

extension WelcomeState.Kind {
    /// The welcome step a series counts on, by its shelf (owner decisions
    /// 16 Dec 2026, the API's `shelfPart`): watching or the watchlist on
    /// Watching; up to date, finished or stopped (Watched is history) on
    /// Watched. A kind a later server adds counts on Watching, as
    /// everything but those did before.
    public var part: SetupPart {
        switch self {
        case .finished, .stopped, .upToDate: .watched
        case .watching, .watchlist, .unknown: .watching
        }
    }
}

/// How a series shows on a welcome grid step: ticked (the ✓, counted on the
/// step's button), held (it counts on the other step: its words, no ✓, not
/// counted) or unpicked. The one rule behind both the ✓ and the count, so
/// the two never disagree, and the same as the server's setup parts: the
/// web's `welcomeStanding`, replayed from `contract/rules/welcome-standing`.
public enum WelcomeStanding: String, Sendable, Equatable {
    case ticked, held, unpicked

    /// Each series counts on one step, by its shelf, wherever it was picked.
    /// Steps without a grid have no picks.
    public init(_ state: WelcomeState?, on step: SetupPart) {
        guard let state, step == .watching || step == .watched else {
            self = .unpicked
            return
        }
        self = state.kind.part == step ? .ticked : .held
    }
}

/// The words a picked tile shows, each a template in the welcome answer
/// filled with the state's label (`Welcome.words(_:label:)`): the web's
/// `welcomeTileWords`, replayed from `contract/rules/welcome-standing`.
public enum WelcomeTileWords: String, Sendable, Equatable {
    /// Its own label, where it counts: "Up to S02E05", "Stopped after S4"
    case label
    /// On Watching, a series that counts on Watched: "Watched · Seen it all"
    case onWatched
    /// On Watched, a series that counts on Watching: "Watching · Up to
    /// S02E05". Watched's suggestions leave these out.
    case onWatching

    /// nil while `state` isn't picked.
    public init?(_ state: WelcomeState?, on step: SetupPart) {
        switch WelcomeStanding(state, on: step) {
        case .unpicked:
            return nil
        case .ticked:
            self = .label
        case .held:
            self = step == .watching ? .onWatched : .onWatching
        }
    }
}
