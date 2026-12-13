/// `GET /api/app/config`'s `signIn`: the ways in, their order and words. The
/// bundled copy (`bundled`, the server's default word for word) stands in
/// until the server answers, and for an older server that sends none.
public struct SignInConfig: Decodable, Sendable, Equatable {
    /// The no-scene card's title ("Sign in").
    public var title: String
    /// The line under Apple and the other ways' sheet title ("Other ways to
    /// sign in").
    public var others: String
    public var ways: [SignInWay]

    public init(title: String, others: String, ways: [SignInWay]) {
        self.title = title
        self.others = others
        self.ways = ways
    }

    public init(from decoder: any Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        title = (try? container.decodeIfPresent(String.self, forKey: .title)).flatMap { $0 } ?? Self.bundled.title
        others = (try? container.decodeIfPresent(String.self, forKey: .others)).flatMap { $0 } ?? Self.bundled.others
        let ways = (try? container.decodeIfPresent(Lossy<SignInWay>.self, forKey: .ways))?.elements ?? []
        // A list with no way in would leave the app with none: the bundled one.
        self.ways = ways.isEmpty ? Self.bundled.ways : ways
    }

    private enum CodingKeys: String, CodingKey {
        case title, others, ways
    }

    /// Apple's button shows wherever sign-in starts, when the server lists it.
    public var offersApple: Bool {
        ways.contains { $0.kind == .apple }
    }

    /// Every way but Apple (its own button), in the server's order: the
    /// sheet's rows.
    public var otherWays: [SignInWay] {
        ways.filter { $0.kind != .apple }
    }

    /// What the line under Apple does.
    public var otherLine: OtherWaysLine {
        let others = otherWays
        switch others.count {
        case 0: return .none
        case 1: return .one(others[0])
        default: return .list(others)
        }
    }

    /// The server's default (`APP_CONFIG_DEFAULTS.signIn`), word for word:
    /// the contract's `config/default.json` is checked against it.
    public static let bundled = SignInConfig(
        title: "Sign in",
        others: "Other ways to sign in",
        ways: [
            SignInWay(id: "apple", label: SignInWay.appleLabel),
            SignInWay(id: "passkey", label: "Use a passkey"),
            SignInWay(id: "google", label: "Continue with Google"),
            SignInWay(id: "code", label: "Continue with email", detail: "We email you a code"),
        ]
    )
}
