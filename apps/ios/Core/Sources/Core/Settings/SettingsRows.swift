import Foundation

/// The sections Settings pushes (closed, held tall) or shows beside its list
/// (open wide).
public enum SettingsSection: String, Sendable, Hashable, CaseIterable {
    case profile
    case services
    case connectedApps
    case yourData
    case acknowledgements
}

/// What Settings lists for the viewer. Everything of the account (Profile,
/// Streaming services, Connected apps, Your data, On tvseri.es, Sign out)
/// needs a member; signed out it is Sign in and About.
public struct SettingsRows: Equatable, Sendable {
    public let sections: [SettingsSection]
    public let webLinks: [SettingsWebLink]
    public let showsSignOut: Bool
    public let showsSignIn: Bool

    public init(signedIn: Bool, config: AppConfig) {
        sections = signedIn ? [.profile, .services, .connectedApps, .yourData, .acknowledgements] : [.acknowledgements]
        webLinks = signedIn ? Self.webLinks(config) : []
        showsSignOut = signedIn
        showsSignIn = !signedIn
    }

    /// The server's rows in its order: a kind this build doesn't know is
    /// left out (it has no icon here), so is Connected apps (this build
    /// connects services in the app itself: the server keeps sending that
    /// row for the builds that open the website), and a row whose path isn't
    /// on the site takes the bundled row of its kind.
    private static func webLinks(_ config: AppConfig) -> [SettingsWebLink] {
        config.settings.webLinks.compactMap { link in
            guard link.kind != .unknown, link.kind != .connectedApps else { return nil }
            if link.url(host: probeHost) != nil { return link }
            return AppConfig.bundled.settings.webLinks.first { $0.kind == link.kind }
        }
    }

    /// Any host: only whether the path stays on it matters.
    private static let probeHost = "www.tvseri.es"
}
