import Foundation

/// How a series shows on a welcome grid step: ticked (the ✓, counted on the
/// step's button), held (it belongs to the other step: its words, no ✓,
/// not counted) or unpicked. The one rule behind both the ✓ and the count,
/// so the two never disagree: the web's `welcomeStanding`, replayed from
/// `contract/rules/welcome-standing`.
public enum WelcomeStanding: String, Sendable, Equatable {
    case ticked, held, unpicked

    /// Watching comes before Watched and no series counts on both: a series
    /// marked on Watched (a season stop included) or finished belongs to
    /// Watched; one being watched, caught up or on the watchlist belongs to
    /// Watching. Steps without a grid have no picks.
    public init(_ state: WelcomeState?, on step: SetupPart, markedOnWatched: Bool) {
        guard let state, step == .watching || step == .watched else {
            self = .unpicked
            return
        }
        let home: SetupPart = markedOnWatched || state.kind == .finished ? .watched : .watching
        self = home == step ? .ticked : .held
    }
}
