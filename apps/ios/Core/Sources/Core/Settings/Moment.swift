import Foundation

/// An instant the server sends with the words before it, for the device to
/// word on its own clock (`formatMoment` on the web): words that depend on
/// now never ride in an answer.
/// Codable, as an answer that carries one is kept re-encoded
/// (`SettingsServices`).
public struct Moment: Codable, Sendable, Equatable {
    public enum Style: String, Codable, Sendable {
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

    /// `prefix` and the instant in its style
    /// (`contract/rules/relative-date/formatMoment.json`)
    public func line(now: Date, timeZone: TimeZone = .current) -> String {
        prefix + RelativeDate.moment(date, now: now, style: style, timeZone: timeZone)
    }

    public var date: Date { Date(timeIntervalSince1970: at / 1000) }

    public init(at: Double, prefix: String, style: Style) {
        self.at = at
        self.prefix = prefix
        self.style = style
    }
}
