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
    }

    /// The web's English names, Sunday and January first.
    static let weekdays = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]
    private static let longWeekdays = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"]
    public static let shortMonths = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]
    static let longMonths = [
        "January", "February", "March", "April", "May", "June",
        "July", "August", "September", "October", "November", "December",
    ]

    private static let utc = Calendar.utcGregorian

    /// `formatWhen`: "Today", "Yesterday", the weekday within the last week,
    /// "Jan 8" this year, "Jan 8, 2025" before. Lower case with `capital`
    /// false, for "Watched yesterday". Days are the API's UTC days; a line
    /// the web words in the viewer's own zone (`zone` on `formatWhen`, as
    /// Settings' passkey dates) passes theirs.
    public static func when(_ date: Date, now: Date, capital: Bool = true, timeZone: TimeZone = .gmt) -> String {
        let day = zonedDay(date, timeZone: timeZone)
        let today = zonedDay(now, timeZone: timeZone)
        let days = Self.day(today) - Self.day(day)
        let words: String
        switch days {
        case 0: words = "Today"
        case 1: words = "Yesterday"
        case 2...6: words = weekdays[utc.component(.weekday, from: day) - 1]
        default:
            let isThisYear = utc.component(.year, from: day) == utc.component(.year, from: today)
            words = isThisYear ? monthDay(day) : "\(monthDay(day)), \(utc.component(.year, from: day))"
        }
        guard !capital, days == 0 || days == 1 else { return words }
        return words.lowercased()
    }

    /// `onDay`: a day on either side of now in running text, "today",
    /// "tomorrow", "yesterday", "on Monday" within six days either way, else
    /// "on October 27", its year only for a day of an earlier one. In the
    /// viewer's own zone.
    private static func onDay(_ date: Date, now: Date, timeZone: TimeZone) -> String {
        let day = zonedDay(date, timeZone: timeZone)
        let today = zonedDay(now, timeZone: timeZone)
        switch daysTo(date, now: now, timeZone: timeZone) {
        case 0: return "today"
        case 1: return "tomorrow"
        case -1: return "yesterday"
        case -6...6: return "on \(longWeekdays[utc.component(.weekday, from: day) - 1])"
        default:
            let parts = utc.dateComponents([.year, .month, .day], from: day)
            let words = "on \(longMonths[(parts.month ?? 1) - 1]) \(parts.day ?? 1)"
            let isEarlierYear = day < today && parts.year != utc.component(.year, from: today)
            return isEarlierYear ? "\(words), \(parts.year ?? 0)" : words
        }
    }

    /// `formatMonthDay`: "Mar 4", a UTC day: the server words the same snooze
    /// in its toast.
    public static func monthDay(_ date: Date) -> String {
        let parts = utc.dateComponents([.month, .day], from: date)
        return "\(shortMonths[(parts.month ?? 1) - 1]) \(parts.day ?? 1)"
    }

    /// `syncedWhen`: when a synced watch came in, beside its service in
    /// running text ("Netflix, last night"): `when` lower case, with
    /// "yesterday" said "last night". UTC days, as `when`'s.
    public static func syncedWhen(_ date: Date, now: Date) -> String {
        let words = when(date, now: now, capital: false)
        return words == "yesterday" ? "last night" : words
    }

    /// `syncedNight`: when the sync note's episodes came in, "Last night" for
    /// 24 hours, then `when`: an answer kept that long says its day.
    public static func syncedNight(_ date: Date, now: Date) -> String {
        now.timeIntervalSince(date) <= 86_400 ? "Last night" : when(date, now: now)
    }

    /// `formatMoment`: a moment in its answer's style, the day and the
    /// 24-hour clock in the viewer's own zone. `at` "today at 21:14", "Nov 8
    /// at 21:05" (a status line); `day` the day alone, "today", "Oct 2";
    /// `dayFirst` "Today, 21:14" (lists); `timeFirst` "21:14 today" (a
    /// nav line); `onDay` a day to come or past, "tomorrow", "on Monday".
    public static func moment(_ date: Date, now: Date, style: Moment.Style = .at, timeZone: TimeZone = .current) -> String {
        let clock = clock(date, timeZone: timeZone)
        let label = when(date, now: now, capital: style == .dayFirst, timeZone: timeZone)
        switch style {
        case .day: return label
        case .at: return "\(label) at \(clock)"
        case .timeFirst: return "\(clock) \(label)"
        case .dayFirst: return "\(label), \(clock)"
        case .onDay: return onDay(date, now: now, timeZone: timeZone)
        }
    }

    /// "21:14", the 24-hour clock in the viewer's own zone
    public static func clock(_ date: Date, timeZone: TimeZone = .current) -> String {
        var calendar = utc
        calendar.timeZone = timeZone
        let time = calendar.dateComponents([.hour, .minute], from: date)
        return String(format: "%02d:%02d", time.hour ?? 0, time.minute ?? 0)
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

    /// `premiereLine`: "6 days to the premiere"; a day past is today.
    public static func premiereLine(daysToGo days: Int) -> String {
        switch days {
        case ...0: "The premiere is today"
        case 1: "1 day to the premiere"
        default: "\(days) days to the premiere"
        }
    }

    /// A calendar day's heading, "Thursday, December 24"; `airDate` itself
    /// when it isn't a `YYYY-MM-DD` day.
    public static func longDay(_ airDate: String) -> String {
        guard let date = parseDay(airDate) else { return airDate }
        let parts = utc.dateComponents([.month, .day, .weekday], from: date)
        return "\(longWeekdays[(parts.weekday ?? 1) - 1]), \(longMonths[(parts.month ?? 1) - 1]) \(parts.day ?? 1)"
    }

    /// Whole days from now to a moment's own, in the viewer's zone (0 today,
    /// negative past): what `onDay` words
    public static func daysTo(_ date: Date, now: Date, timeZone: TimeZone = .current) -> Int {
        day(zonedDay(date, timeZone: timeZone)) - day(zonedDay(now, timeZone: timeZone))
    }

    /// Whole UTC days from now to a `YYYY-MM-DD` day (0 today, negative
    /// past); nil without a valid day.
    public static func daysTo(airDate: String, now: Date) -> Int? {
        parseDay(airDate).map { day($0) - day(now) }
    }

    /// `memberSince`: `"today"` on the UTC day of joining, else `"Nov 2024"`;
    /// `nil` when `createdAt` is not a readable ISO-8601 timestamp.
    public static func memberSince(from createdAt: String, now: Date) -> String? {
        guard let joined = instant(createdAt) else { return nil }
        return day(joined) == day(now) ? "today" : monthYear(joined)
    }

    /// `formatMonthYear`: "Jul 2025", in UTC.
    static func monthYear(_ date: Date) -> String {
        "\(shortMonths[utc.component(.month, from: date) - 1]) \(utc.component(.year, from: date))"
    }

    /// True when both moments fall on one UTC day.
    public static func sameUTCDay(_ one: Date, _ other: Date) -> Bool {
        day(one) == day(other)
    }

    /// An ISO instant as the API writes it, with or without milliseconds.
    static func instant(_ text: String) -> Date? {
        if let parsed = try? Date.ISO8601FormatStyle(includingFractionalSeconds: true, timeZone: .gmt).parse(text) {
            return parsed
        }
        return try? Date.ISO8601FormatStyle(includingFractionalSeconds: false, timeZone: .gmt).parse(text)
    }

    /// The day `date` falls on in `timeZone`, as that day's UTC midnight: two
    /// of them are whole days apart whatever the zone's daylight saving.
    private static func zonedDay(_ date: Date, timeZone: TimeZone) -> Date {
        var calendar = utc
        calendar.timeZone = timeZone
        return utc.date(from: calendar.dateComponents([.year, .month, .day], from: date)) ?? date
    }

    /// Whole UTC days since the epoch.
    private static func day(_ date: Date) -> Int {
        Int((date.timeIntervalSince1970 / 86_400).rounded(.down))
    }

    /// A real calendar day in `YYYY-MM-DD`, at noon UTC: the same day in
    /// the zones west of it too, where midnight is still the day before.
    public static func parseDay(_ text: String) -> Date? {
        let parts = text.split(separator: "-", omittingEmptySubsequences: false)
        guard parts.count == 3, parts[0].count == 4, parts[1].count == 2, parts[2].count == 2,
              let year = Int(parts[0]), let month = Int(parts[1]), let day = Int(parts[2])
        else { return nil }
        let components = DateComponents(year: year, month: month, day: day, hour: 12)
        guard let date = utc.date(from: components),
              utc.dateComponents([.year, .month, .day, .hour], from: date) == components
        else { return nil }
        return date
    }
}
