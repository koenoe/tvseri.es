import Foundation

/// Canonical toast and marking wording shared across Show Detail, Modals, Remote,
/// and Context Menus, matching `apps/web/src/lib/marking/copy.ts`.
public enum MarkingCopy {
    public static let wholeShow = "the whole series"
    public static let useReleaseDates = "Use release dates"
    public static let watchingAgain = "Watching again"
    public static let startedMessage = "You’ve already started this series"
    public static let seenMessage = "You’ve already seen this series"
    public static let errorMessage = "Couldn’t save that. It’s back as it was."
    public static let partialMessage = "Saved part of it. The rest is back as it was."
    public static let unavailableMessage = "Your progress for this series didn’t load, so nothing was changed."

    /// "S03E05 Children" or "S03E05".
    public static func episodeLabel(_ ref: Episode.Ref, title: String? = nil) -> String {
        guard let title, !title.isEmpty else { return ref.code }
        return "\(ref.code) \(title)"
    }

    /// "S02E03–E05" inside one season, "S01E04–S02E03" across seasons, or one code.
    public static func episodeRun(_ refs: [Episode.Ref]) -> String {
        let sorted = refs.sorted()
        guard let first = sorted.first, let last = sorted.last else { return "" }
        if first == last { return first.code }
        return first.seasonNumber == last.seasonNumber
            ? "\(first.code)–\(last.shortCode)"
            : "\(first.code)–\(last.code)"
    }

    /// "Marked Season 3 · Just now · incl. 1 skipped · unmarked S03E07–S03E08".
    public static func markedMessage(
        what: String,
        when: String,
        skipped: Int = 0,
        bulk: Bool = false,
        unmarked: [Episode.Ref] = []
    ) -> String {
        let skippedPart = (skipped > 0 && bulk) ? " · incl. \(skipped) skipped" : ""
        let unmarkedPart = unmarked.isEmpty ? "" : " · unmarked \(Episode.Ref.codeRange(unmarked))"
        return "Marked \(what) · \(when)\(skippedPart)\(unmarkedPart)"
    }

    /// Whether a mark toast offers the "Use release dates" follow-up action.
    public static func offersReleaseDates(refsCount: Int, isNowOrUnknown: Bool) -> Bool {
        refsCount > 1 && isNowOrUnknown
    }

    /// "Season 3 unmarked", "The whole series unmarked", "S03E05 Children unmarked".
    public static func unmarkedMessage(_ what: String) -> String {
        "\(capitalised(what)) unmarked"
    }

    /// "Unmarked S03E02–S03E04".
    public static func unmarkedRunMessage(_ refs: [Episode.Ref]) -> String {
        "Unmarked \(Episode.Ref.codeRange(refs))"
    }

    /// "Marked Severance as seen".
    public static func seenMessage(title: String) -> String {
        "Marked \(title) as seen"
    }

    /// "S03E05 Children skipped".
    public static func skippedMessage(_ what: String) -> String {
        "\(capitalised(what)) skipped"
    }

    /// "S03E05 Children no longer skipped".
    public static func unskippedMessage(_ what: String) -> String {
        "\(capitalised(what)) no longer skipped"
    }

    /// "Mark the one before too" / "Mark the 3 before too".
    public static func beforeTooLabel(count: Int) -> String {
        "Mark the \(count == 1 ? "one" : "\(count)") before too"
    }

    /// "The one before" / "The 3 before".
    public static func beforeWhat(count: Int) -> String {
        "The \(count == 1 ? "one" : "\(count)") before"
    }

    /// "Won’t ask again for The Bear".
    public static func neverAskMessage(title: String) -> String {
        "Won’t ask again for \(title)"
    }

    /// "Stopped The Bear at S02E03" or "Stopped The Bear".
    public static func stoppedMessage(title: String, code: String?) -> String {
        if let code, !code.isEmpty {
            return "Stopped \(title) at \(code)"
        }
        return "Stopped \(title)"
    }

    /// "Snoozed The Bear · back Mar 4".
    public static func snoozedMessage(title: String, until: Date) -> String {
        "Snoozed \(title) · back \(WatchDateCalendar.formatMonthDay(until))"
    }

    /// "Everything aired in Season 2 is skipped" or "Everything aired is skipped".
    public static func allSkippedMessage(season: String? = nil) -> String {
        if let season, !season.isEmpty {
            return "Everything aired in \(season) is skipped"
        }
        return "Everything aired is skipped"
    }

    /// "Added The Bear to your watchlist" / "Removed The Bear from your favourites".
    public static func listMessage(title: String, list: SeriesMarkCommand.ListKind, added: Bool) -> String {
        let name = list == .favorites ? "favourites" : "watchlist"
        return added ? "Added \(title) to your \(name)" : "Removed \(title) from your \(name)"
    }

    private static func capitalised(_ text: String) -> String {
        guard let first = text.first else { return text }
        return first.uppercased() + text.dropFirst()
    }
}
