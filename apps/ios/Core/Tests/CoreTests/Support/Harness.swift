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
    let defaultsSuite: String
    let services: AppServices

    var defaults: UserDefaults { UserDefaults(suiteName: defaultsSuite)! }
    var session: AuthSession { services.session }
    var client: APIClient { services.client }

    /// `tokens`: a store of the test's own in place of `store`.
    init(tokens: (any TokenStore)? = nil) {
        let clock = clock
        let suite = "CoreTests.\(UUID().uuidString)"
        defaultsSuite = suite
        UserDefaults(suiteName: suite)?.removePersistentDomain(forName: suite)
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
            traces: SessionTraces(
                urlCache: urlCache,
                notifications: notifications,
                consoleLog: console,
                clearMemberDefaults: {
                    guard let defaults = UserDefaults(suiteName: suite) else { return }
                    HomeSlotHint.clear(from: defaults)
                    CircleRowHint.clear(from: defaults)
                    ProfileLanesHint.clear(from: defaults)
                    SearchSession.clearMemberRecent(from: defaults)
                }
            ),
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

    @MainActor
    func model() -> AppModel {
        AppModel(services: services, defaults: defaults)
    }
}
