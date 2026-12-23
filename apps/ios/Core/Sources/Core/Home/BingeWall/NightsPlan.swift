import Foundation

/// The opened picture's plan: this many episodes a night from tonight, and
/// the day it's done (the web's `nightsPlan`, held to it by
/// `contract/rules/binge-wall/nightsPlan.json`).
public struct NightsPlan: Equatable, Sendable {
    /// "Done in one night", "Done in 3 nights".
    public let done: String
    /// "Tonight", "Fri Dec 25", "Thu Jan 21, 2027".
    public let finish: String
    /// "2h 58m a night".
    public let nightly: String
    public let nights: Int
    /// The last night as `YYYY-MM-DD`.
    public let finishDay: String

    /// `minutes`: all the episodes together; `today`: the viewer's,
    /// `YYYY-MM-DD`.
    public init(episodes: Int, minutes: Double, perNight: Int, today: String) {
        nights = (episodes + perNight - 1) / perNight
        done = nights == 1 ? "Done in one night" : "Done in \(nights) nights"
        let start = WatchDateCalendar.parseISODay(today) ?? .now
        let last = start.addingTimeInterval(Double(nights - 1) * 86_400)
        finishDay = last.formatted(.iso8601.year().month().day())
        finish = nights == 1 ? "Tonight" : WatchDateCalendar.formatAirWeekdayDate(finishDay, now: start) ?? ""
        let nightlyMinutes = minutes / Double(episodes) * Double(min(perNight, episodes))
        nightly = "\(DurationFormat.minutes(Int(nightlyMinutes.rounded()))) a night"
    }
}

/// The episodes a night a picture opens on, and the most its steps reach
/// (the web's `paceOf`).
public struct NightsPace: Equatable, Sendable {
    public let start: Int
    public let most: Int

    /// The steps go up to this many a night, further only when a wall's
    /// first pace is.
    private static let mostANight = 6

    public init(_ key: Home.BingeWall.Key, episodes: Int) {
        // The nights a wall has, and the least it starts at: "What to binge
        // this weekend" opens on a pace that is done by Sunday.
        let (least, nights) = switch key {
        case .tonight, .unknown: (1, 1)
        case .weekend: (2, 3)
        case .month: (2, 30)
        case .season: (3, 90)
        }
        start = min(episodes, max(least, (episodes + nights - 1) / nights))
        most = max(start, min(Self.mostANight, episodes))
    }
}
