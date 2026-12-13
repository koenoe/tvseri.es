import Foundation

/// A row of Settings' On tvseri.es: a feature that lives on the website
/// (importing, exporting), opened there in one tap. Its words and path come
/// from the server's config record, so the copy changes without an App
/// Store release.
public struct SettingsWebLink: Decodable, Sendable, Equatable, Identifiable {
    /// Which row: it picks the row's icon. A kind a later server adds is
    /// `unknown`, and this build leaves that row out.
    public enum Kind: String, OpenEnum {
        /// Sent for the builds that open the website to connect a service;
        /// the app connects them itself now
        case connectedApps = "connected-apps"
        case importHistory = "import"
        case exportHistory = "export"
        case unknown
    }

    public var kind: Kind
    public var title: String
    public var subtitle: String
    /// A path on the website, such as `/settings/import`.
    public var path: String

    public var id: Kind { kind }

    public init(kind: Kind, title: String, subtitle: String, path: String) {
        self.kind = kind
        self.title = title
        self.subtitle = subtitle
        self.path = path
    }

    /// The page on the website at `host`. Only a path on our own site is
    /// opened: a config edit can't send members to another site.
    public func url(host: String) -> URL? {
        // As the server's schema: browsers drop tabs and line breaks, so
        // "/\t/host" would read as "//host".
        let unsafe = CharacterSet.whitespacesAndNewlines.union(.controlCharacters)
        guard path.hasPrefix("/"), !path.hasPrefix("//"), !path.contains("\\"),
              !path.unicodeScalars.contains(where: unsafe.contains)
        else { return nil }
        var components = URLComponents()
        components.scheme = "https"
        components.host = host
        components.path = path
        guard let url = components.url, url.host() == host else { return nil }
        return url
    }

    private enum CodingKeys: String, CodingKey {
        case kind = "id", title, subtitle, path
    }
}
