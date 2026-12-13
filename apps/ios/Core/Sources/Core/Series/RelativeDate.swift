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

    /// A calendar day as numbers (`month` 1–12).
    public struct DayParts: Sendable, Equatable {
        public var year: Int
        public var month: Int
        public var day: Int
    }

    /// How a moment is written (`MomentStyle`).
    public enum MomentStyle: Sendable {
        /// "21:14 today" (nav lines)
        case timeFirst
        /// "Yesterday, 22:40" (lists)
        case dayFirst
        /// "today at 21:14" (a status line)
        case at
        /// The day alone: "today", "Oct 2"
        case day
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
    /// false, for "Watched yesterday". Days are `zone`'s: UTC, the API's day,
    /// unless a line that also shows a clock time reads the viewer's own.
    public static func when(_ date: Date, now: Date, capital: Bool = true, zone: TimeZone = .gmt) -> String {
        let days = dayNumber(now, in: zone) - dayNumber(date, in: zone)
        let parts = dayParts(date, in: zone)
        let words: String
        switch days {
        case 0: words = "Today"
        case 1: words = "Yesterday"
        case 2...6: words = weekdays[weekday(parts) - 1]
        default:
            let monthDay = "\(months[parts.month - 1]) \(parts.day)"
            words = parts.year == dayParts(now, in: zone).year ? monthDay : "\(monthDay), \(parts.year)"
        }
        guard !capital, days == 0 || days == 1 else { return words }
        return words.lowercased()
    }

    /// `formatMoment`: "21:14 today" (`timeFirst`), "Yesterday, 22:40"
    /// (`dayFirst`), "today at 21:14" (`at`: a status line) or the day alone
    /// (`day`). The day is the viewer's (`zone`), the clock 24-hour.
    public static func moment(_ date: Date, now: Date, style: MomentStyle, zone: TimeZone) -> String {
        let label = when(date, now: now, capital: style == .dayFirst, zone: zone)
        guard style != .day else { return label }
        let time = Self.clock(date, zone: zone)
        switch style {
        case .at: return "\(label) at \(time)"
        case .timeFirst: return "\(time) \(label)"
        case .dayFirst: return "\(label), \(time)"
        case .day: return label
        }
    }

    /// A moment's clock in `zone`, 24 hours ("08:05"; the web's `formatClock`).
    public static func clock(_ date: Date, zone: TimeZone = .current) -> String {
        var calendar = Calendar(identifier: .gregorian)
        calendar.timeZone = zone
        let parts = calendar.dateComponents([.hour, .minute], from: date)
        return String(format: "%02d:%02d", parts.hour ?? 0, parts.minute ?? 0)
    }

    /// The moment an answer carries (epoch ms) in the viewer's zone, under `now`.
    public static func moment(epochMs: Double?, now: Date, style: MomentStyle, zone: TimeZone) -> String? {
        epochMs.map { moment(Date(timeIntervalSince1970: $0 / 1000), now: now, style: style, zone: zone) }
    }

    /// A moment's calendar day in `zone`.
    public static func dayParts(_ date: Date, in zone: TimeZone) -> DayParts {
        var calendar = utc
        calendar.timeZone = zone
        let parts = calendar.dateComponents([.year, .month, .day], from: date)
        return DayParts(year: parts.year ?? 1, month: parts.month ?? 1, day: parts.day ?? 1)
    }

    /// A calendar day as a date written in UTC, for its weekday and its number.
    private static func asUTC(_ parts: DayParts) -> Date {
        utc.date(from: DateComponents(year: parts.year, month: parts.month, day: parts.day)) ?? .distantPast
    }

    /// 1 is Sunday, as `Calendar`'s weekday
    private static func weekday(_ parts: DayParts) -> Int {
        utc.component(.weekday, from: asUTC(parts))
    }

    /// Whole days since the epoch of `date`'s day in `zone`.
    private static func dayNumber(_ date: Date, in zone: TimeZone) -> Int {
        Int((asUTC(dayParts(date, in: zone)).timeIntervalSince1970 / 86_400).rounded(.down))
    }

    /// Formats an optional Unix millisecond timestamp using `when(_:now:capital:)`,
    /// returning `fallback` (`"No date"`) when missing.
    public static func when(
        epochMs: Double?,
        now: Date = .now,
        capital: Bool = true,
        fallback: String = "No date"
    ) -> String {
        guard let epochMs, epochMs > 0 else { return fallback }
        return when(Date(timeIntervalSince1970: epochMs / 1000), now: now, capital: capital)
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

    /// `memberSince`: `"today"` on the UTC day of joining, else `"Nov 2024"`;
    /// `nil` when `createdAt` is not a readable ISO-8601 timestamp.
    public static func memberSince(from createdAt: String, now: Date) -> String? {
        guard let joined = parseISO(createdAt) else { return nil }
        if day(joined) == day(now) { return "today" }
        let parts = utc.dateComponents([.year, .month], from: joined)
        guard let month = parts.month, let year = parts.year, (1...12).contains(month) else {
            return nil
        }
        return "\(months[month - 1]) \(year)"
    }

    /// True when both moments fall on one UTC day.
    public static func sameUTCDay(_ one: Date, _ other: Date) -> Bool {
        day(one) == day(other)
    }

    // MARK: Private

    private static func parseISO(_ text: String) -> Date? {
        if let parsed = try? Date.ISO8601FormatStyle(includingFractionalSeconds: true, timeZone: .gmt).parse(text) {
            return parsed
        }
        return try? Date.ISO8601FormatStyle(includingFractionalSeconds: false, timeZone: .gmt).parse(text)
    }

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
