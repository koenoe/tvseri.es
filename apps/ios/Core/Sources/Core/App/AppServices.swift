import Foundation
import Pulse
import Synchronization

/// The app's client stack, built once at launch: one transport, one session,
/// one API client and the screen cache, plus `endSession()`, the one way a
/// session ends.
public final class AppServices: Sendable {
    public let session: AuthSession
    public let client: APIClient
    /// App Attest's app token; nil where there is none to earn (demo builds,
    /// tests).
    public let integrity: AppIntegrity?
    public let screens: ScreenLoader
    public let authServer: AuthServer
    /// The host the sign-in's https callback returns to (the web's).
    public let callbackHost: String
    /// Every end of a session, whoever started it: the shell drops to the
    /// welcome screen on each.
    public let ended: AsyncStream<Void>

    let tokens: any TokenStore
    private let integrityKeys: (any IntegrityKeyStore)?
    private let snapshots: any SnapshotStore
    private let traces: SessionTraces
    private let background: any BackgroundActivity
    /// The clock the session and caches read (a test's hand-moved one).
    let now: @Sendable () -> Date
    private let endedSink: AsyncStream<Void>.Continuation

    public init(
        configuration: AppConfiguration,
        tokens: any TokenStore,
        snapshots: any SnapshotStore,
        traces: SessionTraces,
        transport: any HTTPTransport,
        background: any BackgroundActivity = ForegroundOnly(),
        attest: (any AppAttesting)? = nil,
        integrityKeys: (any IntegrityKeyStore)? = nil,
        now: @escaping @Sendable () -> Date = Date.init
    ) {
        // The session's end hook is wired after `self` exists.
        let hook = EndHook()
        authServer = AuthServer(host: configuration.authHost, transport: transport)
        session = AuthSession(
            store: tokens,
            refresher: authServer,
            now: now,
            background: background,
            onEnd: { await hook.run() }
        )
        if let attest, let integrityKeys {
            integrity = AppIntegrity(
                attest: attest,
                keys: integrityKeys,
                server: IntegrityServer(host: configuration.apiHost, info: configuration.client, transport: transport),
                now: now
            )
        } else {
            integrity = nil
        }
        self.integrityKeys = integrityKeys
        client = APIClient(host: configuration.apiHost, info: configuration.client, session: session, transport: transport, integrity: integrity, now: now)
        screens = ScreenLoader(client: client, store: snapshots, now: now)
        callbackHost = configuration.apiHost
        self.tokens = tokens
        self.snapshots = snapshots
        self.traces = traces
        self.background = background
        self.now = now
        (ended, endedSink) = AsyncStream.makeStream(of: Void.self, bufferingPolicy: .bufferingNewest(1))
        hook.set { [weak self] in await self?.endSession() }
    }

    /// What the Keychain holds of a session.
    public enum StoredSession: Sendable, Equatable {
        case stored
        case empty
        /// It couldn't be read (before the first unlock, or another
        /// Keychain failure): no verdict, so nothing is deleted.
        case unreadable
    }

    /// The pair in the Keychain, read now: the launch's first screen.
    public var storedSession: StoredSession {
        do {
            return try tokens.read() == nil ? .empty : .stored
        } catch {
            return .unreadable
        }
    }

    /// On the first launch of an install, forgets a pair and an App Attest
    /// key the last install left in the Keychain (the key died with it).
    /// Runs before the first screen is chosen.
    public func clearStaleSessionOnFirstLaunch(defaults: UserDefaults = .standard) {
        FirstLaunch.clearStaleSession(tokens: tokens, integrityKeys: integrityKeys, defaults: defaults)
    }

    /// Earns or renews the app token in the background, so the next
    /// requests carry one (launch, back to the foreground). Never waited on.
    public func prepareIntegrity() {
        guard let integrity else { return }
        Task(priority: .utility) { await integrity.prepare() }
    }

    /// Ends the session and leaves nothing of it on the device: the pair in
    /// the Keychain, the screens' snapshots, any cached answer, scheduled and
    /// delivered notifications, the internal console's log, and the
    /// streaming services' sign-ins. Sign-out,
    /// account deletion, `AccountGone` and `invalid_grant` all end here.
    public func endSession() async {
        screens.endSession()
        await session.end()
        snapshots.removeAll()
        traces.urlCache.removeAllCachedResponses()
        await traces.notifications.removeAll()
        traces.consoleLog?.removeAll()
        traces.clearMemberDefaults()
        await traces.forgetConnections()
        endedSink.yield()
    }

    /// Keeps a signed-out refresh token for `sendRevocations()`: in the
    /// Keychain, so a revoke that can't land now (offline, the auth server
    /// down) is sent again at the next launch.
    func revokeLater(_ refreshToken: String) {
        guard let kept = try? tokens.revocations(), !kept.contains(refreshToken) else { return }
        try? tokens.writeRevocations(kept + [refreshToken])
    }

    /// Sends every kept revoke; a landed one is forgotten, the rest wait
    /// for the next call. Never blocks or fails a sign-out.
    func sendRevocations() async {
        guard let kept = try? tokens.revocations(), !kept.isEmpty else { return }
        let server = authServer
        let landed: [String] = await withBackgroundTime("Sign out") {
            var landed: [String] = []
            for token in kept where await server.revoke(token) {
                landed.append(token)
            }
            return landed
        }
        guard !landed.isEmpty, let now = try? tokens.revocations() else { return }
        try? tokens.writeRevocations(now.filter { !landed.contains($0) })
    }

    /// Runs `work` with background time, for what a member started and
    /// expects to finish (the sign-in's exchange, the sign-out's revoke).
    func withBackgroundTime<T: Sendable>(_ name: String, _ work: () async -> T) async -> T {
        await background.run(name, work)
    }
}

extension AppServices {
    /// The running app's stack: the Keychain, the Caches directory, the shared
    /// URL cache and, in Debug, the internal console. `nil` for a
    /// misconfigured build (a missing setting or Keychain group).
    public static func live(
        info: [String: Any]? = Bundle.main.infoDictionary,
        notifications: any NotificationClearing,
        background: any BackgroundActivity,
        forgetConnections: @escaping @Sendable () async -> Void
    ) -> AppServices? {
        guard let configuration = AppConfiguration(info),
              let tokens = ValetTokenStore(accessGroup: configuration.keychainGroup),
              let integrityKeys = ValetIntegrityKeyStore(accessGroup: configuration.keychainGroup)
        else { return nil }
        let console = configuration.startsInternalConsole ? LoggerStore.shared : nil
        let logger = console.map { InternalConsole.networkLogger(store: $0, authHost: configuration.authHost) }
        return AppServices(
            configuration: configuration,
            tokens: tokens,
            snapshots: FileSnapshotStore.caches(),
            traces: SessionTraces(urlCache: .shared, notifications: notifications, consoleLog: console, forgetConnections: forgetConnections),
            transport: URLSessionTransport(logger: logger),
            background: background,
            attest: DeviceAppAttest(),
            integrityKeys: integrityKeys
        )
    }
}

/// The session's end hook, set once `AppServices` exists.
private final class EndHook: Sendable {
    private let action = Mutex<(@Sendable () async -> Void)?>(nil)

    func set(_ action: @escaping @Sendable () async -> Void) {
        self.action.withLock { $0 = action }
    }

    func run() async {
        await action.withLock { $0 }?()
    }
}
