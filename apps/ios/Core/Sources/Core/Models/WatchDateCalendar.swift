import Foundation

/// A date picker's answer: what the mark sends, and which answer it was,
/// for the toast's words ("Last weekend", not the day).
public struct DatePick: Sendable, Equatable {
    public var when: MarkWhen
    public var choice: MarkVia.When

    public init(_ when: MarkWhen, _ choice: MarkVia.When) {
        self.when = when
        self.choice = choice
    }

    public static let now = DatePick(.now, .now)
    public static let unknown = DatePick(.unknown, .unknown)
    public static func release(timeZone: TimeZone = .current) -> DatePick { DatePick(.localRelease(timeZone: timeZone), .release) }

    /// A picked day, at its evening (never later than now).
    public static func day(_ day: Date, choice: MarkVia.When = .day, now: Date = .now, calendar: Calendar = WatchDateCalendar.mondayCalendar()) -> DatePick {
        DatePick(.date(WatchDateCalendar.eveningTimestampMs(for: day, now: now, calendar: calendar)), choice)
    }

    /// "Yesterday": yesterday evening.
    public static func yesterday(now: Date = .now, calendar: Calendar = WatchDateCalendar.mondayCalendar()) -> DatePick {
        day(WatchDateCalendar.yesterday(before: now, calendar: calendar), choice: .yesterday, now: now, calendar: calendar)
    }

    /// "Last weekend": the last Saturday's evening.
    public static func lastWeekend(now: Date = .now, calendar: Calendar = WatchDateCalendar.mondayCalendar()) -> DatePick {
        day(WatchDateCalendar.lastWeekend(before: now, calendar: calendar), choice: .weekend, now: now, calendar: calendar)
    }
}

/// Quick-pick or special watch-date selection highlighted in the inline date panel.
public enum WatchDateChoice: Sendable, Equatable {
    case now
    case yesterday
    case weekend
    case release
    case unknown
    case skipped
}

/// Pure calendar & timestamp helpers for the Monday-first inline watch-date picker.
public enum WatchDateCalendar {
    private static let posixLocale = Locale(identifier: "en_US_POSIX")
    private static let utcCalendar = Calendar.utcGregorian
    private static let airWeekdaySameYearFormatter: DateFormatter = {
        let fmt = DateFormatter()
        fmt.locale = posixLocale
        fmt.timeZone = .gmt
        fmt.dateFormat = "EEE MMM d"
        return fmt
    }()
    private static let airWeekdayFullFormatter: DateFormatter = {
        let fmt = DateFormatter()
        fmt.locale = posixLocale
        fmt.timeZone = .gmt
        fmt.dateFormat = "EEE MMM d, yyyy"
        return fmt
    }()
    private static let monthDayFormatter: DateFormatter = {
        let fmt = DateFormatter()
        fmt.locale = posixLocale
        fmt.timeZone = .autoupdatingCurrent
        fmt.dateFormat = "MMM d"
        return fmt
    }()
    private static let spokenDayFormatter: DateFormatter = {
        let fmt = DateFormatter()
        fmt.locale = posixLocale
        fmt.timeZone = .autoupdatingCurrent
        fmt.dateStyle = .long
        fmt.timeStyle = .none
        return fmt
    }()

    /// Which quick-pick matches a watched episode's date (epoch ms): unknown
    /// without one, else today, yesterday, last weekend or its release day.
    static func choice(at: Double?, unknown: Bool, airDate: String?, now: Date, calendar: Calendar) -> WatchDateChoice? {
        guard !unknown, let at else { return .unknown }
        let watched = Date(timeIntervalSince1970: at / 1000)
        if calendar.isDate(watched, inSameDayAs: now) { return .now }
        if let yesterday = calendar.date(byAdding: .day, value: -1, to: now),
           calendar.isDate(watched, inSameDayAs: yesterday) {
            return .yesterday
        }
        let weekend = lastWeekend(before: now, calendar: calendar)
        if calendar.isDate(watched, inSameDayAs: weekend) { return .weekend }
        if let airDate, !airDate.isEmpty,
           let releaseDate = RelativeDate.parseDay(airDate),
           calendar.isDate(watched, inSameDayAs: releaseDate) {
            return .release
        }
        return nil
    }

    public static func mondayCalendar(timeZone: TimeZone = .current) -> Calendar {
        var cal = Calendar(identifier: .gregorian)
        cal.firstWeekday = 2 // Monday
        cal.timeZone = timeZone
        return cal
    }

    public static func monthStart(for date: Date, calendar: Calendar = mondayCalendar()) -> Date {
        calendar.date(from: calendar.dateComponents([.year, .month], from: date)) ?? date
    }

    public static func yesterday(before now: Date, calendar: Calendar = mondayCalendar()) -> Date {
        calendar.date(byAdding: .day, value: -1, to: now) ?? now
    }

    /// Most recent completed Saturday strictly before `now` (web `when.ts` "Last weekend").
    /// On Sunday (`weekday == 1`), returns Saturday 8 days ago rather than yesterday.
    public static func lastWeekend(before now: Date, calendar: Calendar = mondayCalendar()) -> Date {
        let weekday = calendar.component(.weekday, from: now) // 1 = Sun, 7 = Sat
        let daysBack = weekday == 1 ? 8 : weekday
        return calendar.date(byAdding: .day, value: -daysBack, to: now) ?? now
    }

    /// Slots for a 7-column Monday-first month grid (`nil` = leading blank cell).
    public static func monthGridDays(for monthStart: Date, calendar: Calendar = mondayCalendar()) -> [Date?] {
        guard let range = calendar.range(of: .day, in: .month, for: monthStart) else { return [] }
        let weekday = calendar.component(.weekday, from: monthStart)
        // Monday = 2 -> offset 0; Sunday = 1 -> offset 6.
        let leadingBlanks = (weekday + 5) % 7
        var slots: [Date?] = Array(repeating: nil, count: leadingBlanks)
        for day in range {
            if let date = calendar.date(byAdding: .day, value: day - 1, to: monthStart) {
                slots.append(date)
            }
        }
        return slots
    }

    /// Timestamp in epoch milliseconds for 21:00 local evening on a picked calendar day,
    /// clamped to `now` so picking Today earlier in the day never writes a future timestamp (web `when.ts`).
    public static func eveningTimestampMs(
        for day: Date,
        now: Date = .now,
        calendar: Calendar = mondayCalendar()
    ) -> Int64 {
        let evening = calendar.date(bySettingHour: 21, minute: 0, second: 0, of: day) ?? day
        let clamped = min(evening, now)
        return timestampMs(for: clamped)
    }

    public static func timestampMs(for date: Date) -> Int64 {
        Int64(date.timeIntervalSince1970 * 1000)
    }

    /// Formats a date in US English (`"Mar 4"`), matching web regardless of device locale.
    public static func formatMonthDay(_ date: Date) -> String {
        monthDayFormatter.string(from: date)
    }

    /// Spoken date label for VoiceOver calendar grid cells (e.g. "December 7, 2026").
    public static func spokenDayLabel(_ date: Date) -> String {
        spokenDayFormatter.string(from: date)
    }

    /// Formats a date as `"Mon, Mar 4"` or `"Fri Nov 18"` (`formatAirWeekdayDate` on web).
    public static func formatAirWeekdayDate(_ iso: String, now: Date = .now) -> String? {
        guard let date = RelativeDate.parseDay(iso) else { return nil }
        let sameYear = utcCalendar.component(.year, from: date) == utcCalendar.component(.year, from: now)
        return sameYear
            ? airWeekdaySameYearFormatter.string(from: date)
            : airWeekdayFullFormatter.string(from: date)
    }
}
