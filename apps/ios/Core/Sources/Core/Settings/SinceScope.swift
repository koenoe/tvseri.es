import Foundation

/// How a quick day of How far back is found (the server's
/// `sinceDefinitions`): back from today, the year's first, or where the
/// last sync reached.
public enum SinceBack: Decodable, Sendable, Equatable {
    case days(Int)
    case months(Int)
    case startOfYear
    /// Where the last sync reached; three months back without one
    case lastSync

    private enum CodingKeys: String, CodingKey {
        case count, kind
    }

    public init(from decoder: any Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        switch try c.decode(String.self, forKey: .kind) {
        case "days": self = .days(try c.decode(Int.self, forKey: .count))
        case "months": self = .months(try c.decode(Int.self, forKey: .count))
        case "start-of-year": self = .startOfYear
        case "last-sync": self = .lastSync
        case let kind:
            throw DecodingError.dataCorruptedError(forKey: .kind, in: c, debugDescription: "Not a way back: \(kind)")
        }
    }
}

/// A first sync's How far back, as the card carries it: the quick days as
/// definitions, the lines and the words. The days are found on the phone's
/// own calendar, as the web finds them on the browser's.
public struct SinceScope: Decodable, Sendable, Equatable {
    public struct Choice: Decodable, Sendable, Equatable, Identifiable {
        public let back: SinceBack
        public let id: String
        public let label: String
    }

    /// The row's line per choice: `{day}` the day written out, `{count}` the episodes
    public struct Lines: Decodable, Sendable, Equatable {
        public let everything: String
        public let everythingCounted: String
        public let lastSync: String
        public let since: String
    }

    public struct Words: Decodable, Sendable, Equatable {
        public struct Picker: Decodable, Sendable, Equatable {
            public let from: String
            public let message: String
            public let title: String
        }

        /// The day button's VoiceOver label: `{day}` its day
        public let change: String
        public let everything: String
        public let picker: Picker
        public let since: String
        public let title: String
    }

    public let choices: [Choice]
    /// The service's own line for Everything, where its history isn't one list
    public let everything: String?
    /// The day shown before the member picks one
    public let first: SinceBack
    public let lines: Lines
    /// Where the last sync on an earlier link reached (epoch ms)
    public let resumeFrom: Double?
    /// The history's length, for Everything's line
    public let total: Int?
    public let words: Words
}

/// The member's How far back: from a day's start, or the whole history.
public enum SyncScopeChoice: Sendable, Equatable {
    case since(Date)
    case everything

    /// Sync now's `since`: the day in epoch ms; nil for Everything
    public var since: Double? {
        switch self {
        case let .since(day): (day.timeIntervalSince1970 * 1000).rounded()
        case .everything: nil
        }
    }
}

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
