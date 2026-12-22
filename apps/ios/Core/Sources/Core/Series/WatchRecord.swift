import Foundation

/// What the viewer did with an episode, in words. A dated watch says when
/// with `{when}`, worded here from `at` by the web's rule; every other record
/// is whole ("Skipped").
public struct WatchRecord: Decodable, Sendable, Equatable {
    public struct Source: Decodable, Sendable, Equatable {
        /// "Netflix sync", "Plex", "Imported CSV"
        public var label: String
        /// TMDB square logo URL; nil for CSV
        public var logo: String?

        public init(label: String, logo: String?) {
            self.label = label
            self.logo = logo
        }
    }

    /// Epoch ms of the watch; nil when the words are whole.
    public var at: Double?
    /// Where a watch from elsewhere came from; nil when marked here.
    public var source: Source?
    public var text: String

    public init(at: Double? = nil, source: Source? = nil, text: String) {
        self.at = at
        self.source = source
        self.text = text
    }

    /// The words with `{when}` filled in: "Watched yesterday".
    public func text(now: Date) -> String {
        guard let at, let range = text.range(of: "{when}") else { return text }
        let when = RelativeDate.when(Date(timeIntervalSince1970: at / 1000), now: now, capital: range.lowerBound == text.startIndex)
        return text.replacingCharacters(in: range, with: when)
    }

    /// Which quick-pick in `InlineDatePanel` currently matches this record.
    public func activeDateChoice(
        mark: EpisodeMark,
        airDate: String? = nil,
        now: Date = .now,
        calendar: Calendar = WatchDateCalendar.mondayCalendar()
    ) -> WatchDateChoice? {
        if mark == .skipped { return .skipped }
        guard mark.isWatched else { return nil }
        return WatchDateCalendar.choice(at: at, unknown: mark == .undated, airDate: airDate, now: now, calendar: calendar)
    }
}
