import Foundation

/// `GET /api/app/me`: the signed-in member. Unknown keys are ignored, so the
/// server can add fields without breaking this build.
public struct Me: Codable, Sendable, Equatable {
    public var id: String
    public var username: String
    public var name: String?
    public var email: String?
    /// ISO country code; services and dates follow it.
    public var region: String
    /// When the account was made (ISO 8601); nil in answers from before
    /// the field. Only the first sign-in's welcome reads it.
    public var createdAt: String?
    /// The welcome after sign-up was shown, here or on the web
    /// (`welcomeSeenAt`): after a first sign-in it opens only while this is
    /// false. True in an answer from before the field, so it never opens by
    /// itself for a member a server can't vouch for.
    public var welcomeSeen: Bool

    public init(
        id: String,
        username: String,
        name: String?,
        email: String?,
        region: String,
        createdAt: String? = nil,
        welcomeSeen: Bool = true
    ) {
        self.id = id
        self.username = username
        self.name = name
        self.email = email
        self.region = region
        self.createdAt = createdAt
        self.welcomeSeen = welcomeSeen
    }

    private enum CodingKeys: String, CodingKey {
        case id, username, name, email, region, createdAt, welcomeSeen
    }

    public init(from decoder: any Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        id = try c.decode(String.self, forKey: .id)
        username = try c.decode(String.self, forKey: .username)
        name = try c.decodeIfPresent(String.self, forKey: .name)
        email = try c.decodeIfPresent(String.self, forKey: .email)
        region = try c.decode(String.self, forKey: .region)
        createdAt = try c.decodeIfPresent(String.self, forKey: .createdAt)
        welcomeSeen = try c.decodeIfPresent(Bool.self, forKey: .welcomeSeen) ?? true
    }
}

extension Me {
    /// Whether the sign-in started at `startedAt` made the account (the
    /// web's `isFirstSignIn`): `createdAt` no earlier than a minute before
    /// it. False without a start or for a date it can't read.
    public static func isFirstSignIn(createdAt: String?, startedAt: Date?) -> Bool {
        guard let startedAt, let createdAt else { return false }
        guard let created = RelativeDate.instant(createdAt) else { return false }
        return created >= startedAt.addingTimeInterval(-60)
    }
}

extension Screen where Value == Me {
    public static let me = Screen(key: "me", path: "/api/app/me")
}
