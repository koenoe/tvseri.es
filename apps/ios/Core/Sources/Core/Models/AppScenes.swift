import Foundation

/// `GET /api/app/content/scenes`: Shared Sign-In & error scenes built cleanly from
/// `packages/constants` and bundled as an offline snapshot fallback.
public struct AppScenes: Decodable, Sendable, Equatable {
    public struct StillMeta: Decodable, Sendable, Equatable {
        public var credit: String
        public var ground: String
        public var id: String
        public var phonePosition: String
        public var position: String
        public var quote: String?

        public init(
            credit: String,
            ground: String,
            id: String,
            phonePosition: String,
            position: String,
            quote: String?
        ) {
            self.credit = credit
            self.ground = ground
            self.id = id
            self.phonePosition = phonePosition
            self.position = position
            self.quote = quote
        }
    }

    public struct StillScene: Decodable, Sendable, Equatable {
        public var body: String
        public var code: String
        public var kicker: String
        public var still: StillMeta
        public var title: String

        public init(
            body: String,
            code: String,
            kicker: String,
            still: StillMeta,
            title: String
        ) {
            self.body = body
            self.code = code
            self.kicker = kicker
            self.still = still
            self.title = title
        }
    }

    public struct HeadlineStill: Decodable, Sendable, Equatable, Identifiable {
        public var credit: String
        public var ground: String
        public var headline: String
        public var id: String
        public var phonePosition: String
        public var position: String
        public var quote: String?
        /// The picture itself, for a still the app may not have (Update's).
        public var backdrop: String?

        public init(
            credit: String,
            ground: String,
            headline: String,
            id: String,
            phonePosition: String,
            position: String,
            quote: String?,
            backdrop: String? = nil
        ) {
            self.backdrop = backdrop
            self.credit = credit
            self.ground = ground
            self.headline = headline
            self.id = id
            self.phonePosition = phonePosition
            self.position = position
            self.quote = quote
        }
    }

    public struct NotFoundScene: Decodable, Sendable, Equatable {
        public var body: String
        public var bodyWithPick: String
        public var code: String
        public var kicker: String
        public var stills: [HeadlineStill]

        public init(
            body: String,
            bodyWithPick: String,
            code: String,
            kicker: String,
            stills: [HeadlineStill]
        ) {
            self.body = body
            self.bodyWithPick = bodyWithPick
            self.code = code
            self.kicker = kicker
            self.stills = stills
        }
    }

    public struct OfflineScene: Decodable, Sendable, Equatable {
        /// The app's body, `{page}` for what needs the connection.
        public var appBody: String
        public var body: String
        public var code: String
        public var ground: String
        public var id: String
        public var kicker: String
        public var stills: [HeadlineStill]
        public var title: String

        public init(
            appBody: String,
            body: String,
            code: String,
            ground: String,
            id: String,
            kicker: String,
            stills: [HeadlineStill],
            title: String
        ) {
            self.appBody = appBody
            self.body = body
            self.code = code
            self.ground = ground
            self.id = id
            self.kicker = kicker
            self.stills = stills
            self.title = title
        }

        public func body(for page: String) -> String {
            appBody.replacing("{page}", with: page)
        }
    }

    public struct SignInScene: Decodable, Sendable, Equatable, Identifiable {
        public var backdrop: String?
        public var body: String
        public var credit: String
        public var ground: String
        public var id: String
        public var phonePosition: String
        public var position: String
        public var quote: String?
        public var show: String
        public var title: String

        public init(
            backdrop: String?,
            body: String,
            credit: String,
            ground: String,
            id: String,
            phonePosition: String,
            position: String,
            quote: String?,
            show: String,
            title: String
        ) {
            self.backdrop = backdrop
            self.body = body
            self.credit = credit
            self.ground = ground
            self.id = id
            self.phonePosition = phonePosition
            self.position = position
            self.quote = quote
            self.show = show
            self.title = title
        }
    }

    public struct SignIn: Decodable, Sendable, Equatable {
        public var code: String
        public var kicker: String
        public var primaryAction: String
        public var scenes: [SignInScene]
        public var secondaryAction: String

        public init(
            code: String,
            kicker: String,
            primaryAction: String,
            scenes: [SignInScene],
            secondaryAction: String
        ) {
            self.code = code
            self.kicker = kicker
            self.primaryAction = primaryAction
            self.scenes = scenes
            self.secondaryAction = secondaryAction
        }
    }

    /// The server no longer takes this build.
    public struct UpdateScene: Decodable, Sendable, Equatable {
        public var action: String
        public var body: String
        public var code: String
        public var kicker: String
        public var stills: [HeadlineStill]

        public init(action: String, body: String, code: String, kicker: String, stills: [HeadlineStill]) {
            self.action = action
            self.body = body
            self.code = code
            self.kicker = kicker
            self.stills = stills
        }
    }

    public var dataDown: StillScene
    public var forbidden: StillScene
    public var notFound: NotFoundScene
    public var offline: OfflineScene
    public var serverError: StillScene
    public var signIn: SignIn
    public var update: UpdateScene

    public init(
        dataDown: StillScene,
        forbidden: StillScene,
        notFound: NotFoundScene,
        offline: OfflineScene,
        serverError: StillScene,
        signIn: SignIn,
        update: UpdateScene
    ) {
        self.dataDown = dataDown
        self.forbidden = forbidden
        self.notFound = notFound
        self.offline = offline
        self.serverError = serverError
        self.signIn = signIn
        self.update = update
    }

    /// Raw bundled JSON bytes for offline snapshot fallback and Debug demo stubbing.
    public static let bundledJSONData: Data = {
        guard let url = Bundle.module.url(forResource: "scenes", withExtension: "json"),
              let data = try? Data(contentsOf: url) else {
            preconditionFailure("Missing bundled scenes.json in Core resources")
        }
        return data
    }()

    /// Decoded bundled snapshot from `scenes.json`.
    public static let bundledFallback: AppScenes = {
        guard let decoded = try? JSONDecoder().decode(AppScenes.self, from: bundledJSONData) else {
            preconditionFailure("Unable to decode bundled scenes.json in Core resources")
        }
        return decoded
    }()
}

extension Screen where Value == AppScenes {
    /// Static build-time Sign-In and error scenes (`GET /api/app/content/scenes`).
    public static var scenes: Screen<AppScenes> {
        Screen(key: "content-scenes", path: "/api/app/content/scenes", access: .public)
    }
}

/// Parses CSS `object-position` strings (`"50% 38%"`, `"center 35%"`, `"left bottom"`)
/// into normalized `(x, y)` focal coordinates clamped to `0...1`.
public struct CSSObjectPosition: Sendable, Equatable {
    public let x: Double
    public let y: Double

    public init(x: Double, y: Double) {
        self.x = min(1, max(0, x))
        self.y = min(1, max(0, y))
    }

    public static let center = CSSObjectPosition(x: 0.5, y: 0.5)

    public static func parse(_ raw: String) -> CSSObjectPosition {
        let parts = raw
            .trimmingCharacters(in: .whitespacesAndNewlines)
            .lowercased()
            .split(whereSeparator: \.isWhitespace)
            .map(String.init)
        guard !parts.isEmpty else { return .center }

        if parts.count == 1 {
            let token = parts[0]
            switch token {
            case "left": return CSSObjectPosition(x: 0, y: 0.5)
            case "right": return CSSObjectPosition(x: 1, y: 0.5)
            case "top": return CSSObjectPosition(x: 0.5, y: 0)
            case "bottom": return CSSObjectPosition(x: 0.5, y: 1)
            case "center": return .center
            default:
                if let p = parseAxis(token, fallback: 0.5) {
                    return CSSObjectPosition(x: p, y: 0.5)
                }
                return .center
            }
        }

        let x = parseAxis(parts[0], fallback: 0.5) ?? 0.5
        let y = parseAxis(parts[1], fallback: 0.5) ?? 0.5
        return CSSObjectPosition(x: x, y: y)
    }

    private static func parseAxis(_ token: String, fallback: Double) -> Double? {
        switch token {
        case "center": return 0.5
        case "left", "top": return 0
        case "right", "bottom": return 1
        default:
            guard token.hasSuffix("%"), let value = Double(token.dropLast()) else {
                return nil
            }
            return min(1, max(0, value / 100))
        }
    }
}

/// Stills that take turns (sign-in's, offline's, the update screen's), as a shuffled deck: every
/// scene once before any repeats, kept across launches, and a fresh deck never opens on the scene just shown.
/// A plain random pick only avoided back-to-back repeats, so with 12 scenes the
/// same few kept coming round.
public struct SceneDeck: Codable, Equatable, Sendable {
    public private(set) var order: [Int] = []
    /// Where in `order` the scene on screen sits.
    public private(set) var position = -1

    public init() {}

    public var current: Int? {
        order.indices.contains(position) ? order[position] : nil
    }

    /// Moves to the next scene and returns its index.
    public mutating func advance(count: Int, using generator: inout some RandomNumberGenerator) -> Int {
        guard count > 1 else {
            order = count == 1 ? [0] : []
            position = order.isEmpty ? -1 : 0
            return 0
        }
        let shown = current
        // A changed scene list (the server's differs from the bundled one) starts a new deck.
        if order.sorted() == Array(0..<count), position + 1 < order.count {
            position += 1
        } else {
            var next = Array(0..<count).shuffled(using: &generator)
            if let shown, next.first == shown {
                next.swapAt(0, Int.random(in: 1..<count, using: &generator))
            }
            order = next
            position = 0
        }
        return order[position]
    }

    /// Which scenes the deck holds, as it's kept.
    public enum Name: String, Sendable {
        case offline = "offlineSceneDeck.v1"
        case signIn = "signInSceneDeck.v1"
        case update = "updateSceneDeck.v1"
    }

    /// The next scene from the deck kept in `defaults`, which it saves back.
    public static func next(_ name: Name, count: Int, defaults: UserDefaults = .standard) -> Int {
        let key = name.rawValue
        var deck = defaults.data(forKey: key)
            .flatMap { try? JSONDecoder().decode(Self.self, from: $0) } ?? Self()
        var generator = SystemRandomNumberGenerator()
        let index = deck.advance(count: count, using: &generator)
        defaults.set(try? JSONEncoder().encode(deck), forKey: key)
        return index
    }
}
