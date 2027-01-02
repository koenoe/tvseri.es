import Foundation

/// A place in the app that something outside it asks for: a message's tap
/// (`PushMessage`) or a link to the website.
public enum AppPlace: Sendable, Equatable {
    /// A page of a member's profile, yours or another's
    public enum MemberPage: Sendable, Equatable {
        case calendar, circle, history, landing
        case shelf(ProfileLibrary.Shelf)
        case year(Int)
    }

    /// `YYYY-MM-DD` in your own calendar
    case calendar(day: String)
    case circle
    /// A service's pass in Connected apps
    case connection(String)
    case member(String, MemberPage = .landing)
    case person(Int)
    case series(Int, season: Int? = nil, episode: Int? = nil)
}

extension AppPlace {
    /// The page a link to the website names; nil for one only the website
    /// has. Which links iOS hands over is the website's to say, and it may
    /// name more than this build knows (`contract/rules/app-links`).
    public init?(link: URL) {
        let path = link.pathComponents.drop { $0 == "/" }
        switch path.first {
        case "person":
            guard let id = Self.id(path.dropFirst().first) else { return nil }
            self = .person(id)
        case "u":
            guard let name = path.dropFirst().first?.lowercased(), name.isHandle,
                  let page = MemberPage(path: Array(path.dropFirst(2)))
            else { return nil }
            self = .member(name, page)
        default:
            guard let id = Self.id(path.first) else { return nil }
            let query = URLComponents(url: link, resolvingAgainstBaseURL: false)?.queryItems ?? []
            func number(_ name: String) -> Int? {
                query.first { $0.name == name }?.value.flatMap { Int($0) }
            }
            self = .series(id, season: number("season"), episode: number("episode"))
        }
    }

    private static func id(_ part: String?) -> Int? {
        part.flatMap { Int($0) }.flatMap { $0 > 0 ? $0 : nil }
    }
}

extension AppPlace.MemberPage {
    /// What follows `/u/{name}` in the website's addresses
    init?(path: [String]) {
        switch (path.first, path.dropFirst().first, path.count) {
        case (nil, _, _): self = .landing
        case ("calendar", nil, _): self = .calendar
        case ("circle", nil, _): self = .circle
        case ("history", nil, _): self = .history
        case ("library", nil, _): self = .shelf(.watching)
        case let ("library", name?, 2):
            guard let shelf = ProfileLibrary.Shelf(rawValue: name), shelf != .unknown else { return nil }
            self = .shelf(shelf)
        case let ("stats", name?, 2):
            // The years with an answer: from the web's first one
            // (`FIRST_STATS_YEAR`) to this one
            let now = Calendar.utcGregorian.component(.year, from: .now)
            guard let year = Int(name), (2000...now).contains(year) else { return nil }
            self = .year(year)
        default: return nil
        }
    }
}
