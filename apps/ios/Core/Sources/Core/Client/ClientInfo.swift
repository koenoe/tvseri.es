import Foundation

/// Who is calling: sent on every request as `x-client-platform` and
/// `x-client-version`. The server compares the build number with the config
/// record's minimum and answers 426 below it.
public struct ClientInfo: Sendable, Equatable {
    public var platform: String
    /// The build number (`CFBundleVersion`), not the marketing version.
    public var version: String

    public init(platform: String = "ios", version: String) {
        self.platform = platform
        self.version = version
    }

    /// The running app's build number.
    public static func current(bundle: Bundle = .main) -> ClientInfo {
        ClientInfo(version: bundle.object(forInfoDictionaryKey: "CFBundleVersion") as? String ?? "0")
    }
}
