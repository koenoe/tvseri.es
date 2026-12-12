import Foundation

/// The marking words the app says itself, from the web's `lib/marking/copy.ts`:
/// the follow-up buttons, the errors, and the presses refused before any
/// write. A saved write's toast is the server's (`SeriesMarkResult.toast`).
public enum MarkingCopy {
    public static let useReleaseDates = "Use release dates"
    public static let startedMessage = "You’ve already started this series"
    public static let seenMessage = "You’ve already seen this series"
    public static let errorMessage = "Couldn’t save that. It’s back as it was."
    public static let partialMessage = "Saved part of it. The rest is back as it was."
    public static let unavailableMessage = "Your progress for this series didn’t load, so nothing was changed."
    /// A write that met an ended session (the web's `SIGN_IN_MESSAGE`), with
    /// `signInLabel` as its action.
    public static let signInMessage = "Please sign in to use this feature"
    public static let signInLabel = "Sign in"
    /// A failed write's toast action (the web's `core.ts`): the same press again.
    public static let tryAgainLabel = "Try again"

    /// "S02E03–E05" inside one season, "S01E04–S02E03" across seasons, or one code.
    public static func episodeRun(_ refs: [Episode.Ref]) -> String {
        let sorted = refs.sorted()
        guard let first = sorted.first, let last = sorted.last else { return "" }
        if first == last { return first.code }
        return first.seasonNumber == last.seasonNumber
            ? "\(first.code)–\(last.shortCode)"
            : "\(first.code)–\(last.code)"
    }

    /// "Mark the one before too" / "Mark the 3 before too".
    public static func beforeTooLabel(count: Int) -> String {
        "Mark the \(count == 1 ? "one" : "\(count)") before too"
    }

    /// "Everything aired in Season 2 is skipped" or "Everything aired is skipped".
    public static func allSkippedMessage(season: String? = nil) -> String {
        if let season, !season.isEmpty {
            return "Everything aired in \(season) is skipped"
        }
        return "Everything aired is skipped"
    }

    // MARK: - The Library's bulk actions (`copy.ts` `BULK_DONE`, `BULK_ALREADY`, `BULK_FAILED`)

    /// What a bulk action did: "Removed 4 series from your watchlist".
    public static func bulkDone(_ action: ProfileLibrary.BulkActionKind, count: Int) -> String {
        let series = "\(count) series"
        return switch action {
        case .favouritesAdd: "Added \(series) to your favourites"
        case .favouritesRemove: "Removed \(series) from your favourites"
        case .resume: "Watching \(series) again"
        case .stop: "Stopped \(series)"
        case .unstop: "\(series) no longer stopped"
        case .watchlistAdd: "Added \(series) to your watchlist"
        case .watchlistRemove: "Removed \(series) from your watchlist"
        case .unknown: "Updated \(series)"
        }
    }

    /// An add whose series were all on the list already.
    public static func bulkAlready(_ action: ProfileLibrary.BulkActionKind) -> String? {
        switch action {
        case .favouritesAdd: "Already in your favourites"
        case .watchlistAdd: "Already on your watchlist"
        default: nil
        }
    }

    /// "2 couldn’t be removed": the part of a bulk action that failed.
    public static func bulkFailed(_ action: ProfileLibrary.BulkActionKind, count: Int) -> String {
        let verb = switch action {
        case .favouritesAdd, .watchlistAdd: "added"
        case .favouritesRemove, .watchlistRemove: "removed"
        case .resume: "set to watching again"
        case .stop: "stopped"
        case .unstop: "put back"
        case .unknown: "updated"
        }
        return "\(count) couldn’t be \(verb)"
    }
}
