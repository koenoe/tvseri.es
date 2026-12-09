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
}
