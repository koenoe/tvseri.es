#if DEMO
import Foundation
import Synchronization

/// The profile's failure states in the demo (STATE-GAPS 10 Dec, Library and
/// profile rows), so each can be reached and tested: the web stub's outage
/// ids, for the App API's profile routes. `ghost` is no member at all, in
/// every demo; the rest are asked for (`DemoServices.model(outages:)`), so
/// the snapshot and parity suites keep their answers.
nonisolated final class DemoOutages: Sendable {
    enum Outage: Hashable, Sendable {
        /// History's first Came from or Jump pick (a `from` or `month` read): 503 once.
        case historyPickOnce
        /// The Stopped shelf: 503.
        case stoppedShelf
        /// History's next page and a member's Circle's next page: 503 until `heal()`.
        case nextPage
        /// Stats for a year after 2026 (the demo's year): 404, as the route
        /// answers a year still to come.
        case futureStats
        /// The visitor overview's match and year so far: unread (null).
        case visitorBlocks
        /// Every overview read: 503 (the profile's identity rides on it).
        case overview
        /// The App API's own null parts (`contract/app/profile-overview/`
        /// `visitor-follow-failed`, `visitor-counts-failed`, `owner-outage`):
        /// the follow state unknown, the counts unread, every owner lane,
        /// Favourites and Recently watched unread.
        case followUnknown
        case countsUnknown
        case ownerLanes
        /// The welcome's own answer (`GET /api/app/welcome`): 503 until
        /// `heal()`, so its failed screen and Try again can be reached.
        case welcome
    }

    private let outages: Set<Outage>
    private let state = Mutex(State())

    private struct State {
        var pickFailed = false
        var healed = false
    }

    init(_ outages: Set<Outage> = []) {
        self.outages = outages
    }

    /// The handle with no member behind it.
    static let ghost = "ghost"

    /// From now on the next pages, and the welcome, answer.
    func heal() {
        state.withLock { $0.healed = true }
    }

    /// An outage's answer for this request, or nil for the demo's own.
    func answer(_ request: URLRequest) -> (status: Int, body: String)? {
        guard let url = request.url, request.httpMethod ?? "GET" == "GET" else { return nil }
        if outages.contains(.welcome), url.path() == "/api/app/welcome", !state.withLock({ $0.healed }) {
            return (503, #"{"error":"Unavailable"}"#)
        }
        let parts = url.path().split(separator: "/").map(String.init) // api app u :username :endpoint …
        guard parts.count >= 4, parts[0] == "api", parts[1] == "app", parts[2] == "u" else { return nil }
        if parts[3] == Self.ghost {
            return (404, #"{"error":"NotFound"}"#)
        }
        let endpoint = parts.count > 4 ? parts[4] : ""
        let query = Dictionary(
            (URLComponents(url: url, resolvingAgainstBaseURL: false)?.queryItems ?? []).map { ($0.name, $0.value ?? "") },
            uniquingKeysWith: { first, _ in first }
        )
        let unavailable = (status: 503, body: #"{"error":"Unavailable"}"#)
        switch endpoint {
        case "overview" where outages.contains(.overview):
            return unavailable
        case "history":
            if outages.contains(.nextPage), query["cursor"] != nil, !state.withLock({ $0.healed }) {
                return unavailable
            }
            if outages.contains(.historyPickOnce), query["from"] != nil || query["month"] != nil {
                let first = state.withLock { state in
                    defer { state.pickFailed = true }
                    return !state.pickFailed
                }
                if first { return unavailable }
            }
        case "library":
            if outages.contains(.stoppedShelf), query["shelf"] == "stopped" {
                return unavailable
            }
        case "social":
            if outages.contains(.nextPage), query["cursor"] != nil, !state.withLock({ $0.healed }) {
                return unavailable
            }
        case "stats":
            if outages.contains(.futureStats), let year = parts.count > 5 ? Int(parts[5]) : nil, year > 2026 {
                return (404, #"{"error":"NotFound"}"#)
            }
        default:
            break
        }
        return nil
    }

    /// The demo's answer with this outage's parts taken out, or as it is.
    func patch(_ body: String, for request: URLRequest) -> String {
        guard let url = request.url else { return body }
        let parts = url.path().split(separator: "/").map(String.init)
        guard parts.count >= 5, parts[2] == "u" else { return body }
        switch parts[4] {
        case "overview" where !outages.isDisjoint(with: [.visitorBlocks, .followUnknown, .countsUnknown, .ownerLanes]):
            return Self.patched(body) { answer in
                if outages.contains(.visitorBlocks) {
                    answer["yearSoFar"] = NSNull()
                    if var visitor = answer["visitor"] as? [String: Any] {
                        visitor["match"] = NSNull()
                        answer["visitor"] = visitor
                    }
                }
                if var identity = answer["identity"] as? [String: Any] {
                    if outages.contains(.followUnknown), identity["isOwner"] as? Bool == false {
                        identity["following"] = NSNull()
                    }
                    if outages.contains(.countsUnknown) {
                        identity["countsFailed"] = true
                        for count in ["episodesCount", "finishedCount", "followersCount", "followingCount"] {
                            identity[count] = 0
                        }
                    }
                    answer["identity"] = identity
                }
                if outages.contains(.ownerLanes), var owner = answer["owner"] as? [String: Any] {
                    for lane in ["upNext", "almostDone", "outNow", "catchingUp", "comingUp", "paused", "seasonLedger", "circle"] {
                        owner[lane] = NSNull()
                    }
                    answer["owner"] = owner
                    answer["favourites"] = NSNull()
                    answer["recentlyWatched"] = NSNull()
                }
            }
        case "history" where outages.contains(.nextPage):
            // The diary runs on past its first page.
            let cursor = URLComponents(url: url, resolvingAgainstBaseURL: false)?.queryItems?.contains { $0.name == "cursor" } ?? false
            guard !cursor else { return body }
            return Self.patched(body) { $0["nextCursor"] = "demo-history-2" }
        case "circle" where outages.contains(.nextPage):
            // A member's following runs on past its first page.
            return Self.patched(body) { answer in
                if var following = answer["visitorFollowing"] as? [String: Any] {
                    following["nextCursor"] = "demo-following-2"
                    answer["visitorFollowing"] = following
                }
            }
        default:
            return body
        }
    }

    private static func patched(_ json: String, _ change: (inout [String: Any]) -> Void) -> String {
        guard var answer = (try? JSONSerialization.jsonObject(with: Data(json.utf8))) as? [String: Any] else { return json }
        change(&answer)
        guard let data = try? JSONSerialization.data(withJSONObject: answer) else { return json }
        return String(decoding: data, as: UTF8.self)
    }
}
#endif
