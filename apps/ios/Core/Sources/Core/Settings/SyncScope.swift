import Foundation

/// How far back's days and words, on the phone's calendar (the web's
/// `syncScope.ts` on the browser's): each day at its start.
public enum SyncScope {
    private static let shortMonths = RelativeDate.shortMonths
    private static let longMonths = [
        "January", "February", "March", "April", "May", "June",
        "July", "August", "September", "October", "November", "December",
    ]

    /// `back`'s day from `now`, at the day's start
    public static func day(_ back: SinceBack, now: Date, scope: SinceScope, calendar: Calendar = .current) -> Date {
        let start = { (date: Date) in calendar.startOfDay(for: date) }
        switch back {
        case let .days(count):
            return start(calendar.date(byAdding: .day, value: -count, to: now) ?? now)
        case let .months(count):
            return start(calendar.date(byAdding: .month, value: -count, to: now) ?? now)
        case .startOfYear:
            return calendar.dateInterval(of: .year, for: now)?.start ?? start(now)
        case .lastSync:
            guard let resumeFrom = scope.resumeFrom else {
                return start(calendar.date(byAdding: .month, value: -3, to: now) ?? now)
            }
            return start(Date(timeIntervalSince1970: resumeFrom / 1000))
        }
    }

    /// The day shown before the member picks one
    public static func defaultSince(_ scope: SinceScope, now: Date, calendar: Calendar = .current) -> Date {
        day(scope.first, now: now, scope: scope, calendar: calendar)
    }

    /// The choice as it reads, and as Sync now sends it: the member's, else
    /// the day first shown
    public static func shown(_ pick: SyncScopeChoice?, scope: SinceScope, now: Date, calendar: Calendar = .current) -> SyncScopeChoice {
        pick ?? .since(defaultSince(scope, now: now, calendar: calendar))
    }

    /// The picker's quick days, each with its day
    public static func choices(_ scope: SinceScope, now: Date, calendar: Calendar = .current) -> [(choice: SinceScope.Choice, day: Date)] {
        scope.choices.map { ($0, day($0.back, now: now, scope: scope, calendar: calendar)) }
    }

    /// The row's line: what the choice reads, in the server's words
    public static func line(_ pick: SyncScopeChoice, scope: SinceScope, calendar: Calendar = .current) -> String {
        switch pick {
        case .everything:
            if let everything = scope.everything, !everything.isEmpty { return everything }
            return scope.total.map { scope.lines.everythingCounted.replacing("{count}", with: grouped($0)) } ?? scope.lines.everything
        case let .since(day):
            if let resumeFrom = scope.resumeFrom,
               calendar.startOfDay(for: Date(timeIntervalSince1970: resumeFrom / 1000)) == day {
                return scope.lines.lastSync
            }
            return scope.lines.since.replacing("{day}", with: dayWords(day, calendar: calendar))
        }
    }

    /// "August 19, 2026"
    public static func dayWords(_ day: Date, calendar: Calendar = .current) -> String {
        let parts = calendar.dateComponents([.year, .month, .day], from: day)
        return "\(longMonths[(parts.month ?? 1) - 1]) \(parts.day ?? 1), \(parts.year ?? 0)"
    }

    /// The day button's words: "Aug 19", with the year only when it isn't this one
    public static func buttonWords(_ day: Date, now: Date, calendar: Calendar = .current) -> String {
        let parts = calendar.dateComponents([.year, .month, .day], from: day)
        let short = "\(shortMonths[(parts.month ?? 1) - 1]) \(parts.day ?? 1)"
        return parts.year == calendar.component(.year, from: now) ? short : "\(short), \(parts.year ?? 0)"
    }

    /// "1,203": the web's `formatGrouped`
    public static func grouped(_ count: Int) -> String {
        count.formatted(.number.grouping(.automatic).locale(Locale(identifier: "en_GB")))
    }
}
