import Foundation

/// The web's relative-date words (`contract/rules/relative-date`): words that
/// depend on "now" never ride in an answer, so the app words them by the same
/// rules. Days are UTC days and the words are the web's English, whatever the
/// device's region.
public enum RelativeDate {
    public struct Countdown: Sendable, Equatable {
        public enum Unit: String, Sendable {
            case today, day, week, month
        }

        public let count: Int
        public let unit: Unit

        public init(count: Int, unit: Unit) {
            self.count = count
            self.unit = unit
        }
    }

    private static let weekdays = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]
    private static let months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]

    private static let utc: Calendar = {
        var calendar = Calendar(identifier: .gregorian)
        calendar.timeZone = .gmt
        return calendar
    }()

    /// `formatWhen`: "Today", "Yesterday", the weekday within the last week,
    /// "Jan 8" this year, "Jan 8, 2025" before. Lower case with `capital`
    /// false, for "Watched yesterday".
    public static func when(_ date: Date, now: Date, capital: Bool = true) -> String {
        let days = day(now) - day(date)
        let parts = utc.dateComponents([.year, .month, .day, .weekday], from: date)
        let words: String
        switch days {
        case 0: words = "Today"
        case 1: words = "Yesterday"
        case 2...6: words = weekdays[(parts.weekday ?? 1) - 1]
        default:
            let monthDay = "\(months[(parts.month ?? 1) - 1]) \(parts.day ?? 1)"
            let sameYear = parts.year == utc.component(.year, from: now)
            words = sameYear ? monthDay : "\(monthDay), \(parts.year ?? 0)"
        }
        guard !capital, days == 0 || days == 1 else { return words }
        return words.lowercased()
    }

    /// `formatCountdown`: an upcoming tile's line, "Fri · in 3 days",
    /// "Fri · tomorrow", "Fri · today" (a past day is today), or "Date to be
    /// announced" without a valid `YYYY-MM-DD`.
    public static func countdown(airDate: String, now: Date) -> String {
        guard let air = parseDay(airDate), let days = daysTo(airDate: airDate, now: now) else { return "Date to be announced" }
        let weekday = weekdays[utc.component(.weekday, from: air) - 1]
        let words = switch days {
        case ...0: "today"
        case 1: "tomorrow"
        default: "in \(days) days"
        }
        return "\(weekday) · \(words)"
    }

    /// `countdownOf`: days to go as a count and unit: today (0 or less), days
    /// under two weeks, weeks under 13 weeks, then months of 30.44 days.
    public static func countdownOf(daysToGo days: Int) -> Countdown {
        switch days {
        case ...0: Countdown(count: 0, unit: .today)
        case ..<14: Countdown(count: days, unit: .day)
        case ..<91: Countdown(count: Int((Double(days) / 7).rounded()), unit: .week)
        default: Countdown(count: Int((Double(days) / 30.44).rounded()), unit: .month)
        }
    }

    /// Whole UTC days from now to a `YYYY-MM-DD` day (0 today, negative
    /// past); nil without a valid day.
    public static func daysTo(airDate: String, now: Date) -> Int? {
        parseDay(airDate).map { day($0) - day(now) }
    }

    // MARK: Private

    /// Whole UTC days since the epoch.
    private static func day(_ date: Date) -> Int {
        Int((date.timeIntervalSince1970 / 86_400).rounded(.down))
    }

    /// A real calendar day in `YYYY-MM-DD`, at its UTC midnight.
    private static func parseDay(_ text: String) -> Date? {
        let parts = text.split(separator: "-", omittingEmptySubsequences: false)
        guard parts.count == 3, parts[0].count == 4, parts[1].count == 2, parts[2].count == 2,
              let year = Int(parts[0]), let month = Int(parts[1]), let day = Int(parts[2])
        else { return nil }
        let components = DateComponents(year: year, month: month, day: day)
        guard let date = utc.date(from: components),
              utc.dateComponents([.year, .month, .day], from: date) == components
        else { return nil }
        return date
    }
}
