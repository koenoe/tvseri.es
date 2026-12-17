import Foundation

/// An instant the server sends with the words before it, for the device to
/// word on its own clock (`formatMoment` on the web): words that depend on
/// now never ride in an answer.
public struct Moment: Decodable, Sendable, Equatable {
    public enum Style: String, Decodable, Sendable {
        /// "today at 21:14"
        case at
        case day
        case dayFirst = "day-first"
        case timeFirst = "time-first"
    }

    /// Epoch ms
    public let at: Double
    public let prefix: String
    public let style: Style

    /// `prefix` and the instant; nil for a style whose rule the device
    /// doesn't have yet (only `at`'s is in `contract/rules/relative-date/
    /// formatMoment.json`; the others come with Plex and the activity), so
    /// a place falls back to words of its own rather than guess.
    public func line(now: Date, timeZone: TimeZone = .current) -> String? {
        guard style == .at else { return nil }
        return prefix + RelativeDate.moment(Date(timeIntervalSince1970: at / 1000), now: now, timeZone: timeZone)
    }
}
