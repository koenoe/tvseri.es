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

    public struct NotFoundStill: Decodable, Sendable, Equatable, Identifiable {
        public var credit: String
        public var ground: String
        public var headline: String
        public var id: String
        public var phonePosition: String
        public var position: String
        public var quote: String?

        public init(
            credit: String,
            ground: String,
            headline: String,
            id: String,
            phonePosition: String,
            position: String,
            quote: String?
        ) {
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
        public var stills: [NotFoundStill]

        public init(
            body: String,
            bodyWithPick: String,
            code: String,
            kicker: String,
            stills: [NotFoundStill]
        ) {
            self.body = body
            self.bodyWithPick = bodyWithPick
            self.code = code
            self.kicker = kicker
            self.stills = stills
        }
    }

    public struct OfflineScene: Decodable, Sendable, Equatable {
        public var body: String
        public var code: String
        public var ground: String
        public var id: String
        public var kicker: String
        public var title: String

        public init(
            body: String,
            code: String,
            ground: String,
            id: String,
            kicker: String,
            title: String
        ) {
            self.body = body
            self.code = code
            self.ground = ground
            self.id = id
            self.kicker = kicker
            self.title = title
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

    public var dataDown: StillScene
    public var forbidden: StillScene
    public var notFound: NotFoundScene
    public var offline: OfflineScene
    public var serverError: StillScene
    public var signIn: SignIn

    public init(
        dataDown: StillScene,
        forbidden: StillScene,
        notFound: NotFoundScene,
        offline: OfflineScene,
        serverError: StillScene,
        signIn: SignIn
    ) {
        self.dataDown = dataDown
        self.forbidden = forbidden
        self.notFound = notFound
        self.offline = offline
        self.serverError = serverError
        self.signIn = signIn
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

/// Pure random scene picker for rotating Sign-In stills without back-to-back repeats.
public enum SignInScenePicker {
    public static func pickInitial(count: Int) -> Int {
        var generator = SystemRandomNumberGenerator()
        return pickInitial(count: count, using: &generator)
    }

    public static func pickInitial(count: Int, using generator: inout some RandomNumberGenerator) -> Int {
        guard count > 1 else { return 0 }
        return Int.random(in: 0..<count, using: &generator)
    }

    public static func pickNext(after current: Int, count: Int) -> Int {
        var generator = SystemRandomNumberGenerator()
        return pickNext(after: current, count: count, using: &generator)
    }

    public static func pickNext(
        after current: Int,
        count: Int,
        using generator: inout some RandomNumberGenerator
    ) -> Int {
        guard count > 1 else { return 0 }
        let normalizedCurrent = ((current % count) + count) % count
        let step = Int.random(in: 1..<count, using: &generator)
        return (normalizedCurrent + step) % count
    }
}
