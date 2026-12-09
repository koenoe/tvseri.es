import Foundation

/// Your circle's row on a series page as this device last saw it, for one
/// signed-in member (the web's `data-show-circle` and `circleHint`), so the
/// page reserves the row's box before the member's answer lands and nothing
/// moves when it does. It never guesses:
/// - the member follows nobody: no row is ever reserved;
/// - the series' last answer here had the row: its box, at that size;
/// - else (a first visit, unknown): nothing, and the row fades in.
///
/// `{ v, u, followsNobody, rows }`: the version, the member's id it belongs
/// to, and per series the row's people. Cosmetic only: what the page reads
/// decides what is shown, and corrects the hint for that series.
public struct CircleRowHint: Codable, Equatable, Sendable {
    /// The row as it was drawn: its people and how many of them have a
    /// taste (whom it names first), enough to lay out its exact box.
    public struct Row: Codable, Equatable, Sendable {
        public var people: Int
        public var taste: Int

        public init(people: Int, taste: Int) {
            self.people = people
            self.taste = taste
        }

        /// The people named and the "+N" after them, as `namedCircle` counts.
        public func naming(maxNamed: Int) -> (named: Int, rest: Int) {
            let pool = taste > 0 ? taste : people
            let named = min(pool, maxNamed)
            return (named, max(0, people - named))
        }
    }

    public enum Reserve: Equatable, Sendable {
        case nothing
        case row(Row)
    }

    public static let version = 1
    public static let defaultsKey = "tvseries.circleRowHint"

    public var v: Int
    /// The signed-in member's id; another member's hint is never read.
    public var u: String
    /// Known from the member's own profile: nil until it's been seen here.
    public var followsNobody: Bool?
    /// Series id → its row, for the series whose last answer had one.
    public var rows: [String: Row]

    public init(member: String, followsNobody: Bool? = nil, rows: [String: Row] = [:]) {
        v = Self.version
        u = member
        self.followsNobody = followsNobody
        self.rows = rows
    }

    /// What `seriesID`'s page reserves before the answer.
    public func reserve(seriesID: Int) -> Reserve {
        if followsNobody == true { return .nothing }
        guard let row = rows[String(seriesID)] else { return .nothing }
        return .row(row)
    }

    /// The series' answer: its row from now on, or none.
    public mutating func record(_ me: SeriesMe, seriesID: Int) {
        let people = me.knownCircle
        if people.isEmpty {
            rows[String(seriesID)] = nil
        } else {
            rows[String(seriesID)] = Row(people: people.count, taste: people.filter { $0.state != .wants }.count)
            // Someone in the circle has it: the member follows someone.
            followsNobody = false
        }
    }

    /// The member's own following count, from their profile.
    public mutating func recordFollowing(count: Int) {
        followsNobody = count == 0
    }

    /// The stored hint for `member`, or nil (none, another member's, an
    /// older version, unreadable).
    public static func load(member: String, from defaults: UserDefaults = .standard) -> CircleRowHint? {
        guard let data = defaults.data(forKey: defaultsKey),
              let hint = try? JSONDecoder().decode(CircleRowHint.self, from: data),
              hint.v == version, hint.u == member
        else { return nil }
        return hint
    }

    public func save(to defaults: UserDefaults = .standard) {
        if let data = try? JSONEncoder().encode(self) {
            defaults.set(data, forKey: Self.defaultsKey)
        }
    }

    public static func clear(from defaults: UserDefaults = .standard) {
        defaults.removeObject(forKey: defaultsKey)
    }
}
