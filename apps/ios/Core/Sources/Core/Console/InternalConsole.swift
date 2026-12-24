import Foundation
import Pulse

/// Pulse, the in-app network and log console. It links into every build
/// (SwiftPM can't drop a product per configuration) but starts only where the
/// build's Info.plist says `TVSInternalConsole = YES`: Debug. TestFlight and
/// the App Store share one Release binary, so Release never starts it.
public enum InternalConsole {
    public static let infoKey = "TVSInternalConsole"

    public static func isEnabled(_ info: [String: Any]? = Bundle.main.infoDictionary) -> Bool {
        info?[infoKey] as? String == "YES"
    }

    /// The network logger the transport records through. The auth server is
    /// never logged (token requests and answers carry the refresh token);
    /// nor are a service's link (its body is the streaming session), the
    /// Plex URL's answer (a secret) and App Attest's routes (they answer the
    /// app token). `Authorization`, the app token and token fields are
    /// redacted everywhere else.
    public static func networkLogger(store: LoggerStore = .shared, authHost: String) -> NetworkLogger {
        var configuration = NetworkLogger.Configuration()
        configuration.excludedHosts = [authHost]
        configuration.excludedURLs = ["*/api/app/attest/*", "*/me/connections/*/link", "*/me/plex/url"]
        configuration.sensitiveHeaders = ["Authorization", "x-app-token"]
        configuration.sensitiveDataFields = ["access_token", "refresh_token", "accessToken", "refreshToken"]
        return NetworkLogger(store: store, configuration: configuration)
    }
}
