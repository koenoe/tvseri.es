import Foundation

/// The build's settings, from the Info.plist keys Config/*.xcconfig fills in.
public struct AppConfiguration: Sendable, Equatable {
    public var apiHost: String
    public var authHost: String
    /// `<Team ID>.<group>`, as in the entitlements.
    public var keychainGroup: String
    public var client: ClientInfo
    public var startsInternalConsole: Bool

    /// `nil` when a setting is missing or wasn't expanded: a misconfigured
    /// build, caught by the app's tests rather than at a member's launch.
    public init?(_ info: [String: Any]?) {
        func value(_ key: String) -> String? {
            guard let value = info?[key] as? String, !value.isEmpty, !value.contains("$(") else { return nil }
            return value
        }
        guard let apiHost = value("TVSAPIHost"),
              let authHost = value("TVSAuthHost"),
              let keychainGroup = value("TVSKeychainGroup"),
              let build = value("CFBundleVersion")
        else { return nil }
        self.apiHost = apiHost
        self.authHost = authHost
        self.keychainGroup = keychainGroup
        client = ClientInfo(version: build)
        startsInternalConsole = InternalConsole.isEnabled(info)
    }
}
