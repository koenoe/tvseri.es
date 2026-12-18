import Foundation

/// A live card's week (the web's `scrobbleWeek.ts`): the seven calendar
/// days ending today on the phone's own calendar, each mark counted on its
/// day, and the bars' heights. Replayed from `contract/rules/week-bars/`.
public enum WeekBars {
    public struct Day: Equatable, Sendable, Identifiable {
        /// The local calendar date, `YYYY-MM-DD`
        public let key: String
        /// "Fri Nov 13"
        public let label: String
        /// "F"
        public let letter: String
        public let count: Int
        public let isToday: Bool
        public var id: String { key }
    }

    /// A day without marks is a 3 pt stub; a day with one never under 8
    static let emptyBar: Double = 3
    public static let minBar: Double = 8

    private static let weekdays = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]
    private static let months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]

    /// The seven days ending on `today` in `zone`, oldest first, stepping by
    /// calendar date (a week with a clock change still has seven days)
    public static func week(marks: [Date], today: Date = .now, zone: TimeZone = .current) -> [Day] {
        var local = Calendar(identifier: .gregorian)
        local.timeZone = zone
        let parts = local.dateComponents([.year, .month, .day], from: today)
        return week(marks: marks, today: (parts.year ?? 1970, parts.month ?? 1, parts.day ?? 1), zone: zone)
    }

    /// `today` as the rule gives it: a calendar day
    public static func week(marks: [Date], today: (year: Int, month: Int, day: Int), zone: TimeZone) -> [Day] {
        var counts: [String: Int] = [:]
        for mark in marks {
            counts[dayKey(mark, zone: zone), default: 0] += 1
        }
        var utc = Calendar(identifier: .gregorian)
        utc.timeZone = .gmt
        let last = utc.date(from: DateComponents(year: today.year, month: today.month, day: today.day)) ?? .distantPast
        return (0 ..< 7).map { index in
            let date = utc.date(byAdding: .day, value: index - 6, to: last) ?? last
            let parts = utc.dateComponents([.year, .month, .day, .weekday], from: date)
            let weekday = weekdays[((parts.weekday ?? 1) - 1) % 7]
            let dayKey = key(parts.year ?? 0, parts.month ?? 0, parts.day ?? 0)
            return Day(
                key: dayKey,
                label: "\(weekday) \(months[((parts.month ?? 1) - 1) % 12]) \(parts.day ?? 0)",
                letter: String(weekday.prefix(1)),
                count: counts[dayKey] ?? 0,
                isToday: index == 6
            )
        }
    }

    /// A bar's height: its count scaled to the busiest day's (`tallest`)
    public static func barHeight(count: Int, busiest: Int, tallest: Double, atLeast: Double = minBar) -> Double {
        guard count > 0, busiest > 0 else { return emptyBar }
        return max(atLeast, (Double(count) / Double(busiest) * tallest).rounded())
    }

    /// "Fri Nov 13: 3 episodes", a bar's VoiceOver name
    public static func dayName(_ day: Day) -> String {
        dayName(label: day.label, count: day.count)
    }

    public static func dayName(label: String, count: Int) -> String {
        "\(label): \(count == 0 ? "no episodes" : episodes(count))"
    }

    /// "1 episode", "3 episodes"
    public static func episodes(_ count: Int) -> String {
        count == 1 ? "1 episode" : "\(count) episodes"
    }

    /// The phone's own day `date` falls on, as a `Day`'s key
    public static func key(of date: Date) -> String {
        dayKey(date, zone: .current)
    }

    /// The calendar day `date` falls on in `zone`, as a `Day`'s key
    private static func dayKey(_ date: Date, zone: TimeZone) -> String {
        var local = Calendar(identifier: .gregorian)
        local.timeZone = zone
        let parts = local.dateComponents([.year, .month, .day], from: date)
        return key(parts.year ?? 0, parts.month ?? 0, parts.day ?? 0)
    }

    private static func key(_ year: Int, _ month: Int, _ day: Int) -> String {
        String(format: "%04d-%02d-%02d", year, month, day)
    }
}
