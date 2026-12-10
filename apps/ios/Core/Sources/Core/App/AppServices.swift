import Foundation
import Pulse
import Synchronization

/// The app's client stack, built once at launch: one transport, one session,
/// one API client and the screen cache, plus `endSession()`, the one way a
/// session ends.
public final class AppServices: Sendable {
    public let session: AuthSession
    public let client: APIClient
    public let screens: ScreenLoader
    public let authServer: AuthServer
    /// The host the sign-in's https callback returns to (the web's).
    public let callbackHost: String
    /// Every end of a session, whoever started it: the shell drops to the
    /// welcome screen on each.
    public let ended: AsyncStream<Void>

    let tokens: any TokenStore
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
        client = APIClient(host: configuration.apiHost, info: configuration.client, session: session, transport: transport, now: now)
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

    /// Whether a pair is stored: the launch's first screen. A Keychain that
    /// can't be read yet (before the first unlock) keeps the session.
    public var hasSession: Bool {
        do {
            return try tokens.read() != nil
        } catch {
            return true
        }
    }

    /// On the first launch of an install, forgets a pair the last install
    /// left in the Keychain. Runs before the first screen is chosen.
    public func clearStaleSessionOnFirstLaunch(defaults: UserDefaults = .standard) {
        FirstLaunch.clearStaleSession(tokens: tokens, defaults: defaults)
    }

    /// Ends the session and leaves nothing of it on the device: the pair in
    /// the Keychain, the screens' snapshots, any cached answer, scheduled and
    /// delivered notifications, and the internal console's log. Sign-out,
    /// account deletion, `AccountGone` and `invalid_grant` all end here.
    public func endSession() async {
        screens.endSession()
        await session.end()
        snapshots.removeAll()
        traces.urlCache.removeAllCachedResponses()
        await traces.notifications.removeAll()
        traces.consoleLog?.removeAll()
        traces.clearMemberDefaults()
        endedSink.yield()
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
        background: any BackgroundActivity
    ) -> AppServices? {
        guard let configuration = AppConfiguration(info),
              let tokens = ValetTokenStore(accessGroup: configuration.keychainGroup)
        else { return nil }
        let console = configuration.startsInternalConsole ? LoggerStore.shared : nil
        let logger = console.map { InternalConsole.networkLogger(store: $0, authHost: configuration.authHost) }
        return AppServices(
            configuration: configuration,
            tokens: tokens,
            snapshots: FileSnapshotStore.caches(),
            traces: SessionTraces(urlCache: .shared, notifications: notifications, consoleLog: console),
            transport: URLSessionTransport(logger: logger),
            background: background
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
