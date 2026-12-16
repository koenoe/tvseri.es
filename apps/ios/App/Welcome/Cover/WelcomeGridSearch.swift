import Observation

/// The grids' search field, kept out of the cover's own state: a keystroke
/// updates only the field and the search's runner that read it, never the
/// cover's body or the grid.
@MainActor
@Observable
final class WelcomeGridSearch {
    var query = "" {
        didSet {
            let typed = !query.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty
            // Set only when it flips: the grid reads this, never `query`,
            // so a keystroke re-draws the field and the search's task alone.
            if typed != hasQuery { hasQuery = typed }
        }
    }
    /// Whether there is anything to search for: the grid shows results
    /// instead of suggestions.
    private(set) var hasQuery = false
    /// Mirrors the field's focus for the step swipe, which reads it only
    /// when a drag ends.
    var isFocused = false
    /// Bumped to ask the field to give up its focus (a step change, Cancel).
    private(set) var blurRequests = 0

    func reset() {
        query = ""
        blurRequests &+= 1
    }

    func blur() {
        blurRequests &+= 1
    }
}
