import Observation

/// The grids' search field, kept out of the cover's own state: a keystroke
/// updates only the field and the grid that read it, never the cover's body.
@MainActor
@Observable
final class WelcomeGridSearch {
    var query = ""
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
