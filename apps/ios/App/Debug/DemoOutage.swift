#if DEMO
import Core
import Foundation

/// The demo's failure and edge states, each reached by an id or a value as
/// the web's stub API reaches them (`e2e/stub-api/fixtures/show-outage.ts`),
/// so a test or a person with the demo build can open every state the web
/// handles. Everything else answers as the demo always does.
nonisolated enum DemoOutage {
    /// A series' or a person's own read answers 503 at once: the data-down page.
    static let down = 900_090
    /// The series loads in part (`sectionsSeries`: the cast and the
    /// recommendations failed), every other read of it answers 503: the
    /// credits, seasons, an episode, the member's progress.
    static let sections = 900_092
    /// The Bear with a member's progress (the contract's `series-me/partway`,
    /// Next up S03E05), so the wall's Next up pill is there to press.
    static let withProgress = 900_093
    /// No such series or person, or a landing's slug: 404.
    static let missing = 999_998
    static let missingSlug = "ghost"
    /// A theme or network landing whose Spotlight read failed (the
    /// contract's `discover-landing/theme-spotlight-failed`).
    static let spotlightFailedSlug = "dimmed"

    /// Settings' Profile: Save answers 409 (taken) and the recheck after it
    /// fails, so the form says "taken" on its own word.
    static let takenUsername = "gone"
    /// Settings' Profile: Save answers 400 (the server's rules refuse it).
    static let refusedUsername = "refused"
    /// Settings' Profile: the username check fails.
    static let uncheckedUsername = "offline"
    /// Streaming services: the region save answers after 1.5 s…
    static let slowRegion = "NL"
    /// …or fails after 1 s.
    static let failingRegion = "DE"

    /// The series in an outage (`sections`): The Bear with no cast and no
    /// recommendations, each named failed, the answer degraded (the
    /// contract's `series/sections-outage`).
    static var sectionsSeries: String {
        edited(DemoSeriesData.series) { object in
            object["id"] = sections
            object["cast"] = NSNull()
            object["recommendations"] = [Any]()
            object["castFailed"] = true
            object["recommendationsFailed"] = true
            object["degraded"] = true
        }
    }

    /// The demo member's `/home/me` with Continue watching's and This
    /// week's reads failed (the contract's `home-me/continue-failed`), for
    /// `-TVSDemoRowsFailed`.
    static var homeMeRowsFailed: String {
        edited(DemoHomeMeData.member) { object in
            object["continueWatching"] = NSNull()
            object["continueWatchingFailed"] = true
            object["thisWeek"] = [Any]()
            object["thisWeekFailed"] = true
        }
    }

    /// The kind's demo landing with its Spotlight failed.
    static func landingSpotlightFailed(_ kind: String) -> String? {
        DemoDiscoverData.landing(kind).map { json in
            edited(json) { object in
                guard var hero = object["hero"] as? [String: Any] else { return }
                hero["spotlight"] = NSNull()
                hero["spotlightFailed"] = true
                object["hero"] = hero
            }
        }
    }

    private static func edited(_ json: String, _ change: (inout [String: Any]) -> Void) -> String {
        guard var object = (try? JSONSerialization.jsonObject(with: Data(json.utf8))) as? [String: Any] else { return json }
        change(&object)
        guard let data = try? JSONSerialization.data(withJSONObject: object) else { return json }
        return String(decoding: data, as: UTF8.self)
    }

    /// The status this request meets in an outage, nil to answer as usual.
    static func status(method: String, url: URL, body: Data?) async throws -> Int? {
        let path = url.path()
        let parts = path.split(separator: "/").map(String.init)
        switch (method, parts.count > 2 ? parts[2] : "") {
        case ("GET", "series"):
            let id = parts.count > 3 ? Int(parts[3]) : nil
            if id == missing { return 404 }
            if id == down, parts.count == 4 { return 503 }
            if id == sections, parts.count > 4 { return 503 }
            return nil
        case ("GET", "person"):
            let id = parts.count > 3 ? Int(parts[3]) : nil
            if id == missing { return 404 }
            if id == down, parts.count == 4 { return 503 }
            return nil
        case ("GET", "discover"):
            return parts.last == missingSlug ? 404 : nil
        case ("GET", "me") where parts.last == "username-check":
            let draft = URLComponents(url: url, resolvingAgainstBaseURL: false)?.queryItems?.first { $0.name == "username" }?.value
            return draft == uncheckedUsername || draft == takenUsername ? 503 : nil
        case ("PUT", "me") where parts.count == 3:
            struct Sent: Decodable { let username: String }
            let username = body.flatMap { try? JSONDecoder().decode(Sent.self, from: $0) }?.username
            return username == takenUsername ? 409 : username == refusedUsername ? 400 : nil
        case ("PUT", "me") where parts.last == "region":
            struct Sent: Decodable { let region: String }
            let region = body.flatMap { try? JSONDecoder().decode(Sent.self, from: $0) }?.region
            if region == slowRegion { try await Task.sleep(for: .seconds(1.5)) }
            if region == failingRegion {
                try await Task.sleep(for: .seconds(1))
                return 503
            }
            return nil
        default:
            return nil
        }
    }

    /// `-TVSDemoFail "GET /api/app/me,PUT /api/app/me/region"`: requests
    /// that answer 503 for the whole launch.
    static func failures(_ arguments: [String]) -> [String: Int] {
        guard let index = arguments.firstIndex(of: "-TVSDemoFail"), arguments.indices.contains(index + 1) else { return [:] }
        let requests = arguments[index + 1].split(separator: ",").map { $0.trimmingCharacters(in: .whitespaces) }
        return Dictionary(requests.map { ($0, 503) }, uniquingKeysWith: { first, _ in first })
    }
}
#endif
