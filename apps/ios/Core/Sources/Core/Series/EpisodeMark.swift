/// One episode's state, as the wall, the season line and the facts draw it.
public enum EpisodeMark: String, OpenEnum {
    case next
    case open
    case skipped
    case unaired
    /// The server's `"unknown"`: watched, without a day ("don't remember when").
    case undated = "unknown"
    case watched
    /// A mark this build doesn't know. Its raw value is no wire value: the
    /// server's own `"unknown"` is `.undated`.
    case unknown = "_unrecognised"

    /// Watched with or without a watch date.
    public var isWatched: Bool {
        self == .watched || self == .undated
    }

    /// Aired and eligible to mark or skip.
    public var isAired: Bool {
        self != .unaired
    }

    /// Aired and neither watched nor skipped.
    public var isOpen: Bool {
        self == .open || self == .next
    }
}
