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
        /// "tomorrow", "on Monday" (`contract/rules/relative-date/onDay.json`)
        case onDay = "on-day"
        case timeFirst = "time-first"
    }

    /// Epoch ms
    public let at: Double
    public let prefix: String
    public let style: Style

    /// `prefix` and the instant in its style
    /// (`contract/rules/relative-date/formatMoment.json`)
    public func line(now: Date, timeZone: TimeZone = .current) -> String {
        prefix + words(now: now, timeZone: timeZone)
    }

    /// The instant alone, "on Monday"
    public func words(now: Date, timeZone: TimeZone = .current) -> String {
        RelativeDate.moment(date, now: now, style: style, timeZone: timeZone)
    }

    public var date: Date { Date(timeIntervalSince1970: at / 1000) }
}
