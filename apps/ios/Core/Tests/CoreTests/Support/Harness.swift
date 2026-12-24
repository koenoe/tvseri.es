import Core
import Foundation
import Pulse

/// The client stack wired to a fake server, an in-memory token store, a
/// hand-moved clock, and real snapshot, URL cache and console stores in
/// temporary places.
struct Harness {
    let server = FakeServer()
    let store = InMemoryTokenStore()
    /// The install's App Attest key (no App Attest runs: the app sends no token)
    let integrityKeys = InMemoryIntegrityKeyStore()
    let clock = TestClock()
    let notifications = FakeNotifications()
    let background = RecordingBackground()
    let snapshots = FileSnapshotStore(directory: FileManager.default.temporaryDirectory.appending(path: "snapshots-\(UUID().uuidString)"))
    let urlCache = URLCache(memoryCapacity: 1 << 20, diskCapacity: 0, directory: nil)
    let console: LoggerStore
    let defaults = MemoryDefaults()
    let services: AppServices

    var session: AuthSession { services.session }
    var client: APIClient { services.client }

    /// `tokens`: a store of the test's own in place of `store`.
    init(tokens: (any TokenStore)? = nil) {
        let clock = clock
        // On disk: an in-memory store can't run the batch deletes its
        // `removeAll()` uses.
        console = try! LoggerStore(
            storeURL: FileManager.default.temporaryDirectory.appending(path: "console-\(UUID().uuidString).pulse"),
            options: [.create, .synchronous]
        )
        let configuration = AppConfiguration([
            "TVSAPIHost": FakeServer.apiHost,
            "TVSAuthHost": FakeServer.authHost,
            "TVSKeychainGroup": "TEAM.es.tvseri.app",
            "CFBundleVersion": "42",
        ])!
        services = AppServices(
            configuration: configuration,
            tokens: tokens ?? store,
            snapshots: snapshots,
            traces: SessionTraces(urlCache: urlCache, notifications: notifications, consoleLog: console),
            transport: server,
            background: background,
            integrityKeys: integrityKeys,
            now: { clock.now }
        )
    }

    /// Signs in with a pair the server issued, its access token valid for
    /// `validFor` seconds from the test clock's now.
    @discardableResult
    func signIn(validFor: TimeInterval = 3600, accessValid: Bool = true) async throws -> Tokens {
        let pair = await server.issuePair(accessValid: accessValid)
        let tokens = Tokens(accessToken: pair.access, refreshToken: pair.refresh, expiresAt: clock.now + validFor)
        try store.write(tokens)
        return tokens
    }

    /// The API answers `/api/app/me` with the contract's member.
    func answerMe() async throws {
        let body = try Data(contentsOf: Contract.root.appending(path: "app/me/member.json"))
        await server.answerAPI { _ in (200, ["ETag": #"W/"me-1""#], body) }
    }

    /// The API answers The Bear as the contract's member sees it, part way
    /// through season 3, and `extra` (body by path) before that; nothing else
    /// is there.
    func answerTheBear(extra: [String: Data] = [:]) async throws {
        let bear = "/api/app/series/136315"
        let bodies = try [
            bear: Contract.data("app/series/the-bear.json"),
            "\(bear)/history": Contract.data("app/series-history/partway.json"),
            "\(bear)/marks": Contract.data("app/series-marks/mark-episodes.json"),
            "\(bear)/me": Contract.data("app/series-me/partway.json"),
            "\(bear)/seasons/2": Contract.data("app/season/signed-out.json"),
            "\(bear)/seasons/3/me": Contract.data("app/season/next-up.json"),
        ].merging(extra) { $1 }
        await server.answerAPI { request in
            guard let body = bodies[request.url?.path() ?? ""] else { return (404, [:], Data(#"{"error":"NotFound"}"#.utf8)) }
            return (200, [:], body)
        }
    }

    /// A member signed in, their `/me` read.
    @MainActor
    static func signedIn() async throws -> (Harness, AppModel) {
        let h = Harness()
        try await h.signIn()
        try await h.answerMe()
        let model = h.model()
        await model.refresh()
        return (h, model)
    }

    @MainActor
    func model() -> AppModel {
        AppModel(services: services, defaults: defaults)
    }
}
