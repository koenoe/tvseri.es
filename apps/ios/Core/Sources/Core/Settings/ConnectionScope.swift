import Foundation

/// A first sync's "How far back": from a day's start (the viewer's own), or
/// the whole history. Only the first sync on a connection asks.
public enum ConnectionScope: Sendable, Equatable {
    case since(Date)
    case everything
}

public extension ConnectionScope {
    /// The day a first sync reads from; nil for Everything
    var sinceDay: Date? {
        switch self {
        case let .since(day): day
        case .everything: nil
        }
    }
}

/// A quick day of the How far back picker
public struct SinceChoice: Sendable, Equatable, Identifiable {
    public var day: Date
    /// What marks the choice in a test's table: "1w", "last", "1m", "3m", "year"
    public var key: String
    public var label: String

    public var id: String { key }
}

/// How the server says a day of the picker is found: back from today, the
/// year's first, or where the last sync reached
public enum SinceBack: Decodable, Sendable, Equatable {
    case days(Int)
    case months(Int)
    case startOfYear
    case lastSync

    private enum CodingKeys: String, CodingKey {
        case kind, count
    }

    public init(from decoder: any Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        let kind = try c.decode(String.self, forKey: .kind)
        switch kind {
        case "days": self = .days(try c.decode(Int.self, forKey: .count))
        case "months": self = .months(try c.decode(Int.self, forKey: .count))
        case "start-of-year": self = .startOfYear
        case "last-sync": self = .lastSync
        default:
            throw DecodingError.dataCorruptedError(forKey: .kind, in: c, debugDescription: "Not a way back: \(kind)")
        }
    }
}

/// How far back, as the server hands it over with the card (the web's
/// `sinceScope`): the quick days, the day first shown, and the lines. The
/// shape of the rule is the server's, so a change there is the app's; each
/// day is still found on the device's own clock, in the viewer's zone
/// (`contract/rules/connected-apps`, which the app replays).
public struct SinceScope: Decodable, Sendable, Equatable {
    public struct Choice: Decodable, Sendable, Equatable, Identifiable {
        public var back: SinceBack
        public var id: String
        public var label: String
    }

    /// The row's line for each choice: `{day}` is the day ("August 19, 2026"),
    /// `{count}` the episodes
    public struct Lines: Decodable, Sendable, Equatable {
        public var everything: String
        public var everythingCounted: String
        public var lastSync: String
        public var since: String
    }

    public var choices: [Choice]
    /// The day shown before the member picks one
    public var first: SinceBack
    public var lines: Lines

    public init(choices: [Choice], first: SinceBack, lines: Lines) {
        self.choices = choices
        self.first = first
        self.lines = lines
    }
}

/// The How far back rules, in the viewer's zone, so a day is theirs whatever
/// zone the device is read in.
public enum SyncScope {
    private static var utc: Calendar {
        var calendar = Calendar(identifier: .gregorian)
        calendar.timeZone = .gmt
        return calendar
    }

    private static let monthNames = [
        "January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December",
    ]
    private static let shortMonths = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]

    /// The day an instant falls on in `zone`, at its start: its midnight, or
    /// where the clocks skip midnight the first instant after it
    public static func dayStart(of date: Date, in zone: TimeZone) -> Date {
        startOfDay(fields(of: date, in: zone), in: zone)
    }

    /// `date`'s calendar day in `zone` (the web's `zonedParts`).
    private static func fields(of date: Date, in zone: TimeZone) -> DateComponents {
        var calendar = utc
        calendar.timeZone = zone
        return calendar.dateComponents([.year, .month, .day], from: date)
    }

    /// The instant a wall-clock midnight falls on in `zone` (`instantIn`):
    /// a time that comes twice is the first; a time the clocks skip is read
    /// at the offset before the change, so it lands that much later.
    private static func startOfDay(_ day: DateComponents, in zone: TimeZone) -> Date {
        var midnight = day
        midnight.hour = 0
        midnight.minute = 0
        midnight.second = 0
        guard let wall = utc.date(from: midnight) else { return .distantPast }
        func offset(_ at: Date) -> TimeInterval { Double(zone.secondsFromGMT(for: at)) }
        let before = wall.addingTimeInterval(-offset(wall.addingTimeInterval(-86_400)))
        let after = wall.addingTimeInterval(-offset(wall.addingTimeInterval(86_400)))
        let fits = [before, after].filter { $0.addingTimeInterval(offset($0)) == wall }
        return fits.min() ?? before
    }

    /// `date`'s calendar day in `zone` as a UTC noon, for arithmetic on its
    /// fields alone: the day's fields as written, whatever the zone's clocks
    /// say at noon UTC
    private static func calendarDay(_ date: Date, in zone: TimeZone) -> Date {
        var noon = fields(of: date, in: zone)
        noon.hour = 12
        return utc.date(from: noon) ?? date
    }

    /// `date`'s day in `zone`, moved by `amount` of `component` on its
    /// fields alone (never on the zone's clocks), then that day's start
    /// (`dayMoved`)
    private static func dayMoved(
        _ date: Date,
        in zone: TimeZone,
        _ component: Calendar.Component,
        _ amount: Int
    ) -> Date {
        let moved = utc.date(byAdding: component, value: amount, to: calendarDay(date, in: zone)) ?? date
        return startOfDay(utc.dateComponents([.year, .month, .day], from: moved), in: zone)
    }

    /// `back`'s day from `now` (the web's `sinceDay`): "last-sync" is the
    /// day the last sync reached, or three months back with none.
    public static func day(_ back: SinceBack, now: Date, resumeFrom: Date?, zone: TimeZone = .current) -> Date {
        switch back {
        case let .days(count):
            return dayMoved(now, in: zone, .day, -count)
        case let .months(count):
            return dayMoved(now, in: zone, .month, -count)
        case .startOfYear:
            var year = fields(of: now, in: zone)
            year.month = 1
            year.day = 1
            return startOfDay(year, in: zone)
        case .lastSync:
            return resumeFrom.map { dayStart(of: $0, in: zone) } ?? dayMoved(now, in: zone, .month, -3)
        }
    }

    /// The day a first sync reads from before the member picks one
    public static func defaultSince(scope: SinceScope, now: Date, resumeFrom: Date?, zone: TimeZone = .current) -> Date {
        day(scope.first, now: now, resumeFrom: resumeFrom, zone: zone)
    }

    /// The picker's quick days, as the server's definitions find them
    public static func sinceChoices(scope: SinceScope, now: Date, resumeFrom: Date?, zone: TimeZone = .current) -> [SinceChoice] {
        scope.choices.map { choice in
            SinceChoice(day: day(choice.back, now: now, resumeFrom: resumeFrom, zone: zone), key: choice.id, label: choice.label)
        }
    }

    /// "August 19, 2026"
    public static func dayWords(_ day: Date, zone: TimeZone = .current) -> String {
        let parts = RelativeDate.dayParts(day, in: zone)
        return "\(monthName(parts.month, short: false)) \(parts.day), \(parts.year)"
    }

    /// The day button's words: "Aug 19", with the year only when it isn't this one
    public static func buttonWords(day: Date, now: Date, zone: TimeZone = .current) -> String {
        let words = short(day, zone: zone)
        let sameYear = RelativeDate.dayParts(day, in: zone).year == RelativeDate.dayParts(now, in: zone).year
        return sameYear ? words : "\(words), \(RelativeDate.dayParts(day, in: zone).year)"
    }

    /// A quick day under its name in the picker: "Aug 19, 2026"
    public static func choiceWords(_ day: Date, zone: TimeZone = .current) -> String {
        let base = short(day, zone: zone)
        return "\(base), \(RelativeDate.dayParts(day, in: zone).year)"
    }

    /// "Aug 19", by the viewer's zone
    private static func short(_ day: Date, zone: TimeZone) -> String {
        let parts = RelativeDate.dayParts(day, in: zone)
        return "\(monthName(parts.month, short: true)) \(parts.day)"
    }

    private static func monthName(_ month: Int, short: Bool) -> String {
        (short ? shortMonths : monthNames)[max(0, min(11, month - 1))]
    }

    /// The How far back row's line: what the choice reads, in the server's
    /// words (`scope.lines`). Everything: the service's own where its
    /// history isn't one list.
    public static func line(
        _ pick: ConnectionScope,
        scope: SinceScope,
        resumeFrom: Date?,
        total: Int?,
        everything: String? = nil,
        zone: TimeZone = .current
    ) -> String {
        switch pick {
        case .everything:
            if let everything, !everything.isEmpty { return everything }
            return total.map { fill(scope.lines.everythingCounted, count: $0) } ?? scope.lines.everything
        case let .since(day):
            if let resumeFrom, day == dayStart(of: resumeFrom, in: zone) {
                return scope.lines.lastSync
            }
            return fill(scope.lines.since, day: dayWords(day, zone: zone))
        }
    }

    /// A line of the server's with its day or its count in place
    private static func fill(_ line: String, day: String? = nil, count: Int? = nil) -> String {
        line
            .replacingOccurrences(of: "{day}", with: day ?? "")
            .replacingOccurrences(of: "{count}", with: count.map(ConnectionCard.grouped) ?? "")
    }
}
