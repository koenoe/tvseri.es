import Foundation

/// What the viewer did with an episode, in words. A dated watch says when
/// with `{when}`, worded here from `at` by the web's rule; every other record
/// is whole ("Skipped").
public struct WatchRecord: Decodable, Sendable, Equatable {
    public struct Source: Decodable, Sendable, Equatable {
        /// The source as History's Came from names it and `?from=` filters by.
        public var id: ProfileWatchSource
        /// "Netflix sync", "Plex", "Imported CSV"
        public var label: String
        /// TMDB square logo URL; nil for CSV
        public var logo: String?
        /// "Netflix", "Plex", "Imported CSV"
        public var name: String

        public init(id: ProfileWatchSource, label: String, logo: String?, name: String) {
            self.id = id
            self.label = label
            self.logo = logo
            self.name = name
        }
    }

    /// Epoch ms of the watch; nil when the words are whole.
    public var at: Double?
    /// The record as Undo posts it back; nil unless watched.
    public var restore: RestoreWhen?
    /// Where a watch from elsewhere came from; nil when marked here.
    public var source: Source?
    public var text: String

    public init(at: Double? = nil, restore: RestoreWhen? = nil, source: Source? = nil, text: String) {
        self.at = at
        self.restore = restore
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
        if mark == .undated || at == nil { return .unknown }
        guard let at else { return nil }
        let watched = Date(timeIntervalSince1970: at / 1000)
        if calendar.isDate(watched, inSameDayAs: now) { return .now }
        if let yesterday = calendar.date(byAdding: .day, value: -1, to: now),
           calendar.isDate(watched, inSameDayAs: yesterday) {
            return .yesterday
        }
        let weekend = WatchDateCalendar.lastWeekend(before: now, calendar: calendar)
        if calendar.isDate(watched, inSameDayAs: weekend) { return .weekend }
        if let airDate, !airDate.isEmpty,
           let releaseDate = WatchDateCalendar.parseISODay(airDate),
           calendar.isDate(watched, inSameDayAs: releaseDate) {
            return .release
        }
        return nil
    }
}
