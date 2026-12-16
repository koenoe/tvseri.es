import Foundation

/// `GET /api/app/config`: the part of the server's config record the app
/// reads (the build gate is the server's own). Bundled defaults keep the app
/// working offline and before the server sends a field.
public struct AppConfig: Decodable, Sendable, Equatable {
    public struct Settings: Decodable, Sendable, Equatable {
        /// On tvseri.es, in the server's order.
        public var webLinks: [SettingsWebLink]

        public init(webLinks: [SettingsWebLink]) {
            self.webLinks = webLinks
        }

        public init(from decoder: any Decoder) throws {
            let container = try decoder.container(keyedBy: CodingKeys.self)
            let links = try container.decodeIfPresent(Lossy<SettingsWebLink>.self, forKey: .webLinks)?.elements
            webLinks = links ?? AppConfig.bundled.settings.webLinks
        }

        private enum CodingKeys: String, CodingKey {
            case webLinks
        }
    }

    /// What the app needs of the welcome before (or without) its own answer.
    public struct WelcomeWords: Decodable, Sendable, Equatable {
        /// "Welcome didn’t load.": over its Retry.
        public var failed: String
        /// The steps in order, the ones this build draws: the dots its
        /// skeleton shows while it loads.
        public var steps: [SetupPart]

        public init(failed: String, steps: [SetupPart]) {
            self.failed = failed
            self.steps = steps
        }

        private enum CodingKeys: String, CodingKey {
            case failed, steps
        }

        public init(from decoder: any Decoder) throws {
            let c = try decoder.container(keyedBy: CodingKeys.self)
            failed = try c.decode(String.self, forKey: .failed)
            // A step a later server adds is left out, as the welcome's own.
            steps = try c.decode([SetupPart].self, forKey: .steps).filter { $0 != .unknown }
        }
    }

    public var settings: Settings
    /// The ways in (`SignInConfig`).
    public var signIn: SignInConfig
    public var welcome: WelcomeWords

    /// The "On tvseri.es" link of a kind, as Settings lists it.
    public func webLink(_ kind: SettingsWebLink.Kind) -> SettingsWebLink? {
        settings.webLinks.first { $0.kind == kind }
    }

    public init(settings: Settings, signIn: SignInConfig = .bundled, welcome: WelcomeWords = AppConfig.bundledWelcome) {
        self.settings = settings
        self.signIn = signIn
        self.welcome = welcome
    }

    public init(from decoder: any Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        settings = try container.decodeIfPresent(Settings.self, forKey: .settings) ?? Self.bundled.settings
        // An older server sends none, a broken one the wrong shape: either
        // way the bundled ways, so sign-in always has its buttons.
        signIn = (try? container.decodeIfPresent(SignInConfig.self, forKey: .signIn)).flatMap { $0 } ?? .bundled
        welcome = (try? container.decodeIfPresent(WelcomeWords.self, forKey: .welcome)).flatMap { $0 } ?? Self.bundledWelcome
    }

    private enum CodingKeys: String, CodingKey {
        case settings, signIn, welcome
    }

    /// Kept in the app on purpose: the welcome's failed line is shown when
    /// the config itself couldn't load (offline), so it can't come from it.
    /// The server's words and steps (`config/default.json`), word for word
    /// (`theBundledConfigIsTheServersDefault`), until the stored or fresh
    /// config says otherwise.
    public static let bundledWelcome = WelcomeWords(
        failed: "Welcome didn\u{2019}t load.",
        steps: [.services, .watching, .watched, .username, .history]
    )

    /// The server's defaults (`APP_CONFIG_DEFAULTS`), word for word: the
    /// contract's `config/default.json` is checked against them.
    public static let bundled = AppConfig(settings: Settings(webLinks: [
        SettingsWebLink(
            kind: .connectedApps,
            title: "Connect streaming services",
            subtitle: "Sync what you watch automatically, with the tvseri.es browser extension",
            path: "/settings/connected-apps"
        ),
        SettingsWebLink(
            kind: .importHistory,
            title: "Import from a CSV file",
            subtitle: "Bring your watch history in",
            path: "/settings/import"
        ),
        SettingsWebLink(
            kind: .exportHistory,
            title: "Export your history",
            subtitle: "Download everything you\u{2019}ve tracked",
            path: "/settings/data"
        ),
    ]))
}

extension Screen where Value == AppConfig {
    /// The same for everyone, so read without the member's token.
    public static var config: Screen<AppConfig> {
        Screen(key: "app-config", path: "/api/app/config", access: .public)
    }
}
