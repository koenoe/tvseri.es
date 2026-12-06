import Foundation

/// The app's client stack, built once at launch: one transport, one session,
/// one API client and the screen cache.
public final class AppServices: Sendable {
    public let session: AuthSession
    public let client: APIClient
    public let screens: ScreenLoader
    public let snapshots: any SnapshotStore

    public init(configuration: AppConfiguration, tokens: any TokenStore, snapshots: any SnapshotStore) {
        let logger = configuration.startsInternalConsole
            ? InternalConsole.networkLogger(authHost: configuration.authHost)
            : nil
        let transport = URLSessionTransport(logger: logger)
        session = AuthSession(store: tokens, refresher: OpenAuthTokenEndpoint(host: configuration.authHost, transport: transport))
        client = APIClient(host: configuration.apiHost, info: configuration.client, session: session, transport: transport)
        screens = ScreenLoader(client: client, store: snapshots)
        self.snapshots = snapshots
    }

    /// The running app's stack: the Keychain and the Caches directory.
    /// `nil` for a misconfigured build (a missing setting or Keychain group).
    public static func live(info: [String: Any]? = Bundle.main.infoDictionary) -> AppServices? {
        guard let configuration = AppConfiguration(info),
              let tokens = ValetTokenStore(accessGroup: configuration.keychainGroup)
        else { return nil }
        return AppServices(configuration: configuration, tokens: tokens, snapshots: FileSnapshotStore.caches())
    }
}
