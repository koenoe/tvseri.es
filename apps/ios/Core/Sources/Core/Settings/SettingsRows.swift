import Foundation

/// The sections Settings pushes (closed, held tall) or shows beside its list
/// (open wide).
public enum SettingsSection: String, Sendable, Hashable, CaseIterable {
    case profile
    /// After Profile, as the web's sections: the account's ways in.
    case passkeys
    case services
    /// After the services the member pays for: the ones that sync.
    case connectedApps
    /// After what syncs: what the app may tell of it, and of the series
    case notifications
    case yourData
    case acknowledgements
}

/// What Settings lists for the viewer. Everything of the account (Profile,
/// Passkeys, Streaming services, Connected apps, Notifications, Your data, On tvseri.es,
/// Sign out) needs a member;
/// signed out it is Sign in and About.
public struct SettingsRows: Equatable, Sendable {
    public let sections: [SettingsSection]
    public let webLinks: [SettingsWebLink]
    public let showsSignOut: Bool
    public let showsSignIn: Bool

    public init(signedIn: Bool, config: AppConfig) {
        sections = signedIn ? [.profile, .passkeys, .services, .connectedApps, .notifications, .yourData, .acknowledgements] : [.acknowledgements]
        webLinks = signedIn ? Self.webLinks(config) : []
        showsSignOut = signedIn
        showsSignIn = !signedIn
    }

    /// The server's rows in its order: a kind this build doesn't know is
    /// left out (it has no icon here), and a row whose path isn't on the site
    /// takes the bundled row of its kind.
    private static func webLinks(_ config: AppConfig) -> [SettingsWebLink] {
        config.settings.webLinks.compactMap { link in
            guard link.kind != .unknown else { return nil }
            if link.url(host: probeHost) != nil { return link }
            return AppConfig.bundled.settings.webLinks.first { $0.kind == link.kind }
        }
    }

    /// Any host: only whether the path stays on it matters.
    private static let probeHost = "www.tvseri.es"
}
