#if DEMO
import Core
import Foundation

/// A signed-in or signed-out app with no network, for previews, screenshots
/// and UI tests: the in-memory Keychain and a stub API answering as the
/// contract's member. Debug and Profile builds only (`-TVSDemo signedIn|signedOut|update`).
enum DemoServices {
    enum Mode: String {
        case signedIn, signedOut, update
        /// Signed out, and no answer ever arrives: the loading states.
        case loading
    }

    static func fromLaunchArguments(_ arguments: [String] = ProcessInfo.processInfo.arguments) -> AppServices? {
        guard let index = arguments.firstIndex(of: "-TVSDemo"),
              arguments.indices.contains(index + 1),
              let mode = Mode(rawValue: arguments[index + 1])
        else { return nil }
        var answers: [String: String] = [:]
        if arguments.contains("-TVSDemoEmptySpotlight") {
            answers["/api/app/home"] = DemoHomeData.homeWithoutSpotlight
        }
        if arguments.contains("-TVSDemoRowsFailed") {
            answers["/api/app/home/me"] = DemoOutage.homeMeRowsFailed
        }
        // `-TVSDemoAnswer <path> <file>`: a contract fixture as that answer
        for (index, argument) in arguments.enumerated() where argument == "-TVSDemoAnswer" && arguments.indices.contains(index + 2) {
            answers[arguments[index + 1]] = try? String(contentsOfFile: arguments[index + 2], encoding: .utf8)
        }
        return services(mode, answers: answers, failures: DemoOutage.failures(arguments))
    }

    /// - Parameter latency: how long every answer takes (AppTests: an
    ///   answer that lands after the splash's ceiling).
    /// - Parameter hanging: paths whose answers never arrive (a page's
    ///   skeleton while the rest has loaded).
    /// - Parameter gates: paths whose answers wait until their gate opens
    ///   (a page's skeleton, then the moment its answer lands).
    /// - Parameter answers: bodies that replace the demo's for these paths
    ///   (a contract fixture as the answer).
    /// - Parameter failures: statuses for these requests, keyed
    ///   `"METHOD /path"` (`"PUT /api/app/me": 409`).
    /// - Parameter outages: the profile's failure states (`DemoOutages`).
    @MainActor
    static func model(
        _ mode: Mode,
        latency: Duration = .zero,
        hanging: Set<String> = [],
        gates: [DemoGate] = [],
        answers: [String: String] = [:],
        book: DemoBook? = nil,
        failures: [String: Int] = [:],
        outages: DemoOutages = DemoOutages(),
        kept: URL = URL.temporaryDirectory.appending(path: "demo-snapshots-\(UUID().uuidString)")
    ) -> AppModel {
        AppModel(services: services(mode, latency: latency, hanging: hanging, gates: gates, answers: answers, book: book, failures: failures, outages: outages, kept: kept))
    }

    /// - Parameters:
    ///   - log: records every request the app sends (AppTests).
    ///   - kept: the answers on the device: the same folder twice is a relaunch.
    static func services(
        _ mode: Mode,
        log: RequestLog? = nil,
        latency: Duration = .zero,
        hanging: Set<String> = [],
        gates: [DemoGate] = [],
        answers: [String: String] = [:],
        book: DemoBook? = nil,
        failures: [String: Int] = [:],
        outages: DemoOutages = DemoOutages(),
        kept: URL = URL.temporaryDirectory.appending(path: "demo-snapshots-\(UUID().uuidString)")
    ) -> AppServices {
        let tokens = InMemoryTokenStore(
            mode == .signedOut || mode == .loading ? nil : Tokens(accessToken: "demo", refreshToken: "demo", expiresAt: .distantFuture)
        )
        let configuration = AppConfiguration([
            "TVSAPIHost": "www.tvseri.es",
            "TVSAuthHost": "auth.tvseri.es",
            "TVSKeychainGroup": "DEMO.es.tvseri.app",
            "CFBundleVersion": Bundle.main.object(forInfoDictionaryKey: "CFBundleVersion") as? String ?? "1",
        ])!
        return AppServices(
            configuration: configuration,
            tokens: tokens,
            snapshots: FileSnapshotStore(directory: kept),
            traces: SessionTraces(urlCache: URLCache(memoryCapacity: 0, diskCapacity: 0), notifications: NoNotifications(), consoleLog: nil),
            transport: DemoTransport(
                update: mode == .update,
                hangs: mode == .loading,
                latency: latency,
                log: log,
                hanging: hanging,
                gates: gates,
                answers: answers,
                book: book,
                failures: failures,
                outages: outages
            )
        )
    }
}

/// Answers a test changes while its page is up (a run counting on, a write
/// that lands): read before `answers`, a path's latest body each request;
/// a key may name its method ("GET /api/app/me/plex") where a path's read
/// and its writes answer differently.
nonisolated final class DemoBook: @unchecked Sendable {
    private let lock = NSLock()
    private var bodies: [String: String] = [:]

    subscript(path: String) -> String? {
        get { lock.withLock { bodies[path] } }
        set { lock.withLock { bodies[path] = newValue } }
    }
}

/// Holds the answers to `paths` until `open()`: a test draws the page
/// while they load, then lets them land.
actor DemoGate {
    let paths: Set<String>
    private var isOpen = false
    private var waiting: [CheckedContinuation<Void, Never>] = []

    init(_ paths: Set<String>) {
        self.paths = paths
    }

    func pass() async {
        guard !isOpen else { return }
        await withCheckedContinuation { waiting.append($0) }
    }

    func open() {
        isOpen = true
        waiting.forEach { $0.resume() }
        waiting = []
    }

    /// Holds the next answers again (a retry's skeleton, after a first
    /// answer has gone through).
    func close() {
        isOpen = false
    }
}

private struct NoNotifications: NotificationClearing {
    func removeAll() async {}
}

/// The API as the contract's member sees it; 426 for every request in
/// `update` mode.
private struct DemoTransport: HTTPTransport {
    let update: Bool
    var hangs = false
    var latency: Duration = .zero
    var log: RequestLog?
    var hanging: Set<String> = []
    var gates: [DemoGate] = []
    var answers: [String: String] = [:]
    var book: DemoBook?
    var failures: [String: Int] = [:]
    var outages = DemoOutages()

    func send(_ request: URLRequest) async throws -> (Data, HTTPURLResponse) {
        guard let url = request.url else { throw URLError(.badURL) }
        log?.record(url.path())
        if outages.isOffline { throw URLError(.notConnectedToInternet) }
        if hangs || hanging.contains(url.path()) {
            try await Task.sleep(for: .seconds(3600))
        }
        for gate in gates where gate.paths.contains(url.path()) {
            await gate.pass()
        }
        if latency > .zero {
            try await Task.sleep(for: latency)
        }
        if update {
            return (Data(#"{"error":"UpgradeRequired"}"#.utf8), Self.response(url, 426))
        }
        let method = request.httpMethod ?? "GET"
        if let status = failures["\(method) \(url.path())"] {
            return (Data(#"{"error":"Demo"}"#.utf8), Self.response(url, status))
        }
        if let answer = book?["\(method) \(url.path())"] ?? book?[url.path()] ?? answers[url.path()] {
            return (Data(answer.utf8), Self.response(url, 200))
        }
        if let outage = outages.answer(request) {
            return (Data(outage.body.utf8), Self.response(url, outage.status))
        }
        if let status = try await DemoOutage.status(method: method, url: url, body: request.httpBody) {
            let error = status == 404 ? "NotFound" : status == 409 ? "Conflict" : "Demo"
            return (Data(#"{"error":"\#(error)"}"#.utf8), Self.response(url, status))
        }
        switch (method, url.path()) {
        case ("GET", "/api/app/content/scenes"):
            return (AppScenes.bundledJSONData, Self.response(url, 200))
        case ("GET", "/api/app/me"):
            let body = #"{"createdAt":"2024-11-03T10:00:00.000Z","email":"alex@example.com","id":"01STUBALEX0000000000000000","name":"Alex Example","region":"GB","username":"alex","welcomeSeen":true}"#
            return (Data(body.utf8), Self.response(url, 200))
        case ("PUT", "/api/app/me"):
            return (DemoSettingsData.profile(request.httpBody), Self.response(url, 200))
        case ("GET", "/api/app/me/username-check"):
            return (DemoSettingsData.usernameCheck(url), Self.response(url, 200))
        case ("GET", "/api/app/me/watch-providers"):
            return (DemoSettingsData.services(), Self.response(url, 200))
        case ("GET", "/api/app/me/watch-providers/sync"):
            return (DemoSettingsData.servicesSync(), Self.response(url, 200))
        case ("PUT", "/api/app/me/region"):
            return (DemoSettingsData.region(request.httpBody), Self.response(url, 200))
        case ("GET", "/api/app/me/series-states"):
            return (DemoSeriesStates.answer(url), Self.response(url, 200))
        case ("POST", "/passkey/options"):
            return (DemoPasskeysData.signInOptions, Self.response(url, 200))
        case ("GET", "/api/app/me/passkeys"):
            return (DemoPasskeysData.list(), Self.response(url, 200))
        case ("POST", "/api/app/me/passkeys/options"):
            return (DemoPasskeysData.creation, Self.response(url, 200))
        case ("POST", "/api/app/me/passkeys"):
            return (DemoPasskeysData.added(request.httpBody), Self.response(url, 200))
        case let ("PATCH", path) where path.hasPrefix("/api/app/me/passkeys/"):
            return (DemoPasskeysData.renamed(url.lastPathComponent, request.httpBody), Self.response(url, 200))
        case let ("DELETE", path) where path.hasPrefix("/api/app/me/passkeys/"):
            return (DemoPasskeysData.removed(url.lastPathComponent), Self.response(url, 200))
        case ("GET", "/api/app/me/connections"):
            return (Data(DemoConnectionsData.page.utf8), Self.response(url, 200))
        case let ("POST", path) where path.hasPrefix("/api/app/me/connections/") && path.hasSuffix("/link"):
            return (Data(DemoConnectionsData.linked.utf8), Self.response(url, 200))
        case let ("POST", path) where path.hasPrefix("/api/app/me/connections/") && path.hasSuffix("/sync"):
            return (Data(DemoConnectionsData.queued.utf8), Self.response(url, 200))
        case let ("POST", path) where path.hasPrefix("/api/app/me/connections/") && path.hasSuffix("/review/resolve"):
            return (Data(DemoConnectionsData.resolved.utf8), Self.response(url, 200))
        case let ("POST", path) where path.hasPrefix("/api/app/me/connections/") && path.hasSuffix("/review/dismiss"):
            return (Data(DemoConnectionsData.dismissed.utf8), Self.response(url, 200))
        case let ("POST", path) where path.hasPrefix("/api/app/me/connections/") && path.hasSuffix("/review/dismiss-all"):
            return (Data(DemoConnectionsData.dismissedAll.utf8), Self.response(url, 200))
        case let ("GET", path) where path.hasPrefix("/api/app/me/connections/") && path.hasSuffix("/review"):
            return (Data(DemoConnectionsData.reviewPage.utf8), Self.response(url, 200))
        case let ("POST", path) where path.hasPrefix("/api/app/me/connections/") && path.hasSuffix("/keep"):
            return (Data(), Self.response(url, 204))
        case let ("DELETE", path) where path.hasPrefix("/api/app/me/connections/") && path.hasSuffix("/not-this-show"):
            return (Data(), Self.response(url, 204))
        case let ("DELETE", path) where path.hasPrefix("/api/app/me/connections/"):
            return (Data(DemoConnectionsData.disconnected.utf8), Self.response(url, 200))
        case let ("GET", path) where path.hasPrefix("/api/app/me/connections/"):
            return (Data(DemoConnectionsData.detail.utf8), Self.response(url, 200))
        case ("GET", "/api/app/welcome/history"):
            return (Data(DemoConnectionsData.welcomeHistory.utf8), Self.response(url, 200))
        case ("GET", "/api/app/me/plex"):
            return (Data(DemoConnectionsData.plexDetail.utf8), Self.response(url, 200))
        case ("POST", "/api/app/me/plex/url"):
            return (Data(DemoConnectionsData.plexURL.utf8), Self.response(url, 200))
        case ("POST", "/api/app/me/plex"), ("PATCH", "/api/app/me/plex"), ("DELETE", "/api/app/me/plex"):
            return (Data(DemoConnectionsData.plexWritten.utf8), Self.response(url, 200))
        case ("GET", "/api/app/me/counts"):
            return (Data(DemoSettingsData.counts.utf8), Self.response(url, 200))
        case ("GET", "/api/app/welcome"):
            return (Data(DemoWelcomeData.welcome.utf8), Self.response(url, 200))
        case ("GET", "/api/app/welcome/suggestions"):
            return (Data(DemoWelcomeData.suggestions.utf8), Self.response(url, 200))
        case ("GET", "/api/app/welcome/states"):
            return (Data(DemoWelcomeData.states.utf8), Self.response(url, 200))
        case ("PUT", "/api/app/me/welcome"):
            return (Data(DemoWelcomeData.stamped.utf8), Self.response(url, 200))
        case ("DELETE", "/api/app/me"), ("POST", "/revoke"):
            return (Data(), Self.response(url, 200))
        case ("GET", "/api/app/home"):
            return (Data(DemoHomeData.home.utf8), Self.response(url, 200))
        case ("GET", "/api/app/home/me"):
            return (Data(DemoHomeMeData.member.utf8), Self.response(url, 200))
        case ("GET", "/api/app/discover"):
            return (Data(DemoDiscoverData.hub.utf8), Self.response(url, 200))
        case let ("GET", path) where path.hasPrefix("/api/app/discover/"):
            // /api/app/discover/<kind>[/<slug>]: the kind's fixture, any slug.
            let parts = path.split(separator: "/").dropFirst(3).map(String.init)
            let answer = switch parts.count {
            case 1: DemoDiscoverData.index(parts[0])
            // A length's grid read on: one more page, then the end.
            case 3 where parts[2] == "more": DemoDiscoverData.more
            case 2 where parts[1] == DemoOutage.spotlightFailedSlug: DemoOutage.landingSpotlightFailed(parts[0])
            default: DemoDiscoverData.landing(parts.first ?? "")
            }
            if let answer {
                return (Data(answer.utf8), Self.response(url, 200))
            }
            return (Data(#"{"error":"NotFound"}"#.utf8), Self.response(url, 404))
        case ("GET", "/api/app/search"):
            return (Self.search(url), Self.response(url, 200))
        case ("GET", "/api/app/search/me"):
            return (Self.searchMe(url), Self.response(url, 200))
        case let ("GET", path) where path.hasPrefix("/api/app/series/"):
            return (Data(Self.series(path).utf8), Self.response(url, 200))
        case let ("GET", path) where path.hasPrefix("/api/app/u/"):
            return (Data(outages.patch(Self.profile(path, url: url), for: request).utf8), Self.response(url, 200))
        case let ("GET", path) where path.hasPrefix("/api/app/person/"):
            return (Data(Self.person(path).utf8), Self.response(url, 200))
        case let ("GET", path) where path.hasPrefix("/api/app/me/ledger/"):
            return (Data(DemoProfileData.ledgerShow.utf8), Self.response(url, 200))
        case let ("POST", path) where path.hasPrefix("/api/app/u/") && path.hasSuffix("/follow"):
            return (Data(DemoProfileData.followResult(following: true).utf8), Self.response(url, 200))
        case let ("DELETE", path) where path.hasPrefix("/api/app/u/") && path.hasSuffix("/follow"):
            return (Data(DemoProfileData.followResult(following: false).utf8), Self.response(url, 200))
        case ("PUT", "/api/app/me/watch-providers"):
            return (DemoSettingsData.saved(request.httpBody), Self.response(url, 200))
        case ("POST", "/api/app/me/library/bulk"):
            return (Data(DemoProfileData.bulkResult.utf8), Self.response(url, 200))
        case let ("POST", path) where path.hasSuffix("/marks"):
            // No stored marks: the write fails, but late enough that the
            // drawn mark shows first (the perf suite's mark latency), as
            // over a real network, before it's taken back.
            // The press gate's UI test (`DemoOutage.lateMarkFailure`) holds
            // the write out longer, so its check runs before the take-back.
            let out: Duration = path.contains("/\(DemoOutage.lateMarkFailure)/") ? .seconds(10) : .seconds(1.5)
            try await Task.sleep(for: out)
            return (Data(#"{"error":"Demo"}"#.utf8), Self.response(url, 503))
        default:
            return (Data(), Self.response(url, 404))
        }
    }

    /// The series page's answers: production's Tulsa King for 153312 (the
    /// boards' series), Stick, Nocturne and South Park as recorded
    /// (`DemoRecordedSeries`, their pages only), The Bear for every other
    /// id and for those three's seasons. A member's (`…/me`) progress is
    /// The Bear's `mePartway`, whose seasons 1 and 3 carry marks.
    private static func series(_ path: String) -> String {
        var parts = path.split(separator: "/").map(String.init) // api app series :id …
        let signedIn = parts.last == "me"
        if signedIn { parts.removeLast() }
        if parts.dropFirst(3).first == "153312" {
            return tulsaKing(Array(parts.dropFirst(4)))
        }
        let id = Int(parts[3]) ?? 0
        switch parts.dropFirst(4).first {
        case nil where signedIn: return DemoSeriesData.mePartway
        case nil where !signedIn && id == DemoOutage.sections: return DemoOutage.sectionsSeries
        case nil: return DemoRecordedSeries.answer(for: id) ?? DemoSeriesData.series(for: id)
        case "credits": return DemoSeriesData.credits
        case "seasons" where parts.contains("episodes"):
            return DemoSeriesData.episode
        case "seasons":
            let number = parts.last ?? "1"
            switch (number, signedIn) {
            case ("1", true): return DemoSeriesData.seasonWatched
            case ("3", true): return DemoSeriesData.seasonNextUp
            case ("5", _): return DemoSeriesData.seasonAiring
            default:
                // Production's season 1, for every season signed out.
                return DemoSeriesData.seasonSignedOut
            }
        default: return "{}"
        }
    }

    /// Tulsa King signed out, after `…/series/153312`: the page, its seasons
    /// (Specials and 1–4), the credits, and S01E01 and S04E01 (S04E01 for
    /// any other episode).
    private static func tulsaKing(_ rest: [String]) -> String {
        switch (rest.first ?? "", rest.count) {
        case ("", _): return DemoTulsaKingData.series
        case ("credits", _): return DemoTulsaKingData.credits
        case ("seasons", 4...):
            return rest[1] == "1" && rest[3] == "1" ? DemoTulsaKingData.episodeS1E1 : DemoTulsaKingData.episodeS4E1
        case ("seasons", 2):
            switch rest[1] {
            case "0": return DemoTulsaKingData.season0
            case "1": return DemoTulsaKingData.season1
            case "2": return DemoTulsaKingData.season2
            case "3": return DemoTulsaKingData.season3
            default: return DemoTulsaKingData.season4
            }
        default: return "{}"
        }
    }

    /// The person page's answers (`DemoPersonData`): James Degus for
    /// 1721838, the sparse person; Bryan Cranston with Wikidata down for
    /// `wikidataDownID`; Bryan Cranston as the contract has him for his own
    /// id (the snapshots draw it); for every other id Bryan Cranston with
    /// his wife linked (`cranstonFamilyLinked`).
    private static func person(_ path: String) -> String {
        let parts = path.split(separator: "/").map(String.init) // api app person :id …
        let id = parts.count > 3 ? Int(parts[3]) : nil
        let degus = id == DemoPersonData.degusID
        switch parts.count > 4 ? parts[4] : nil {
        case "me": return degus ? DemoPersonData.degusMe : DemoPersonData.cranstonMe
        case "awards": return DemoPersonData.awards
        case "self-credits": return DemoPersonData.selfCredits
        default:
            if degus { return DemoPersonData.degus }
            if id == DemoPersonData.wikidataDownID { return DemoPersonData.wikidataDown }
            return id == cranstonID ? DemoPersonData.cranston : cranstonFamilyLinked
        }
    }

    /// The contract's Bryan Cranston.
    private static let cranstonID = 17_419

    /// No contract fixture has a family member TMDB knows, so the cast's
    /// people link Robin Dearden here, to James Degus's page: every other
    /// demo person is Bryan Cranston, so the push is told apart
    /// (`PersonJourneyTests`, a family name).
    private static let cranstonFamilyLinked: String = {
        guard var page = try? JSONSerialization.jsonObject(with: Data(DemoPersonData.cranston.utf8)) as? [String: Any],
              var family = page["family"] as? [String: Any],
              var spouse = family["spouse"] as? [String: Any],
              var person = spouse["person"] as? [String: Any]
        else { return DemoPersonData.cranston }
        person["id"] = DemoPersonData.degusID
        spouse["person"] = person
        family["spouse"] = spouse
        page["family"] = family
        guard let data = try? JSONSerialization.data(withJSONObject: page) else { return DemoPersonData.cranston }
        return String(decoding: data, as: UTF8.self)
    }()

    private static func profile(_ path: String, url: URL) -> String {
        let parts = path.split(separator: "/").map(String.init) // api app u :username :endpoint ...
        let username = parts.dropFirst(3).first ?? "alex"
        let endpoint = parts.dropFirst(4).first ?? "overview"
        switch endpoint {
        case "overview":
            switch username {
            case "nina": return DemoProfileData.overviewDayZero
            case "mara": return DemoProfileData.overviewVisitor
            default: return DemoProfileData.overviewOwner
            }
        case "library":
            let answer = switch username {
            case "nina": DemoProfileData.libraryEmpty(for: url)
            case "mara": DemoProfileData.libraryVisitor
            default: DemoProfileData.libraryOwner
            }
            return shelved(answer, url: url)
        case "calendar":
            return username == "mara" ? visitor(DemoProfileData.calendarOwner, username: username) : DemoProfileData.calendarOwner
        case "history":
            return username == "mara" ? visitor(DemoProfileData.historyOwner, username: username) : DemoProfileData.historyOwner
        case "circle":
            return username == "mara" ? DemoProfileData.circleVisitor : DemoProfileData.circleOwner
        case "social":
            let kind = parts.dropFirst(5).first ?? "following"
            return kind == "followers" ? DemoProfileData.socialFollowers : DemoProfileData.socialFollowing
        case "stats":
            let stats = DemoProfileData.stats(year: parts.dropFirst(5).first.flatMap { Int($0) })
            return username == "mara" ? visitor(stats, username: username) : stats
        default:
            return "{}"
        }
    }

    /// The owner's answer as a visitor gets it for `username` (the App
    /// API's visitor branches): not the owner's, their handle, no watchlist
    /// tags on calendar tickets (the viewer's own) and no This week in
    /// History's Jump to.
    /// The one recorded shelf answered as the shelf and lens asked for, so
    /// every Library list page lands (the page waits for its own shelf).
    private static func shelved(_ json: String, url: URL) -> String {
        let query = URLComponents(url: url, resolvingAgainstBaseURL: false)?.queryItems ?? []
        let shelf = query.first { $0.name == "shelf" }?.value
        let with = query.first { $0.name == "with" }?.value
        guard shelf != nil || with != nil,
              var answer = (try? JSONSerialization.jsonObject(with: Data(json.utf8))) as? [String: Any]
        else { return json }
        if let shelf { answer["shelf"] = shelf }
        if let with { answer["withFilter"] = with }
        guard let patched = try? JSONSerialization.data(withJSONObject: answer) else { return json }
        return String(decoding: patched, as: UTF8.self)
    }

    private static func visitor(_ json: String, username: String) -> String {
        guard var answer = (try? JSONSerialization.jsonObject(with: Data(json.utf8))) as? [String: Any] else { return json }
        func asVisitor(_ object: inout [String: Any]) {
            if object["isOwner"] != nil { object["isOwner"] = false }
            if object["username"] != nil { object["username"] = username }
        }
        asVisitor(&answer)
        if var identity = answer["identity"] as? [String: Any] {
            asVisitor(&identity)
            identity["following"] = true
            answer["identity"] = identity
        }
        if var days = answer["days"] as? [[String: Any]] {
            for index in days.indices {
                if let tickets = days[index]["tickets"] as? [[String: Any]] {
                    days[index]["tickets"] = tickets.map { var ticket = $0; ticket["onWatchlist"] = false; return ticket }
                }
            }
            answer["days"] = days
        }
        if var jump = answer["jump"] as? [String: Any] {
            jump["thisWeek"] = NSNull()
            answer["jump"] = jump
        }
        guard let patched = try? JSONSerialization.data(withJSONObject: answer) else { return json }
        return String(decoding: patched, as: UTF8.self)
    }

    /// Search answers The Bear for any query, so UITests can open a result;
    /// "jeremy" also answers its lead, for the people rows' snapshots.
    private static func search(_ url: URL) -> Data {
        let query = URLComponents(url: url, resolvingAgainstBaseURL: false)?
            .queryItems?.first { $0.name == "q" }?.value ?? ""
        let people: [[String: Any]] = query.lowercased().contains("jeremy")
            ? [["id": 1_234_567, "image": "", "knownFor": "The Bear, Shameless", "name": "Jeremy Allen White", "role": "Acting"]]
            : []
        let answer: [String: Any] = [
            "first": "series",
            "people": people,
            "query": query,
            "series": [["hasAired": true, "id": 136315, "poster": "", "title": "The Bear", "year": "2022"]],
        ]
        return (try? JSONSerialization.data(withJSONObject: answer)) ?? Data()
    }

    /// The signed-in overlay: the demo's members (`DemoProfileData`) by their
    /// exact `@handle`, as the server matches them.
    private static func searchMe(_ url: URL) -> Data {
        let query = URLComponents(url: url, resolvingAgainstBaseURL: false)?
            .queryItems?.first { $0.name == "q" }?.value ?? ""
        let handle = query.hasPrefix("@") ? String(query.dropFirst()).lowercased() : ""
        let members = ["alex", "nina", "mara"].filter { $0 == handle }.map { ["id": "01STUB\($0.uppercased())", "username": $0] }
        let answer: [String: Any] = ["members": members, "watchedIds": []]
        return (try? JSONSerialization.data(withJSONObject: answer)) ?? Data()
    }

    private static func response(_ url: URL, _ status: Int) -> HTTPURLResponse {
        HTTPURLResponse(url: url, statusCode: status, httpVersion: "HTTP/1.1", headerFields: ["Content-Type": "application/json"])!
    }
}
#endif
