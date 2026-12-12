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

    public init(id: String, username: String, name: String?, email: String?, region: String, createdAt: String? = nil) {
        self.id = id
        self.username = username
        self.name = name
        self.email = email
        self.region = region
        self.createdAt = createdAt
    }
}

extension Me {
    /// Whether the sign-in started at `startedAt` made the account (the
    /// web's `isFirstSignIn`): `createdAt` no earlier than a minute before
    /// it. False without a start or for a date it can't read.
    public static func isFirstSignIn(createdAt: String?, startedAt: Date?) -> Bool {
        guard let startedAt, let createdAt else { return false }
        let format = Date.ISO8601FormatStyle(includingFractionalSeconds: true)
        guard let created = (try? format.parse(createdAt)) ?? (try? Date.ISO8601FormatStyle().parse(createdAt)) else {
            return false
        }
        return created >= startedAt.addingTimeInterval(-60)
    }
}

extension Screen where Value == Me {
    public static let me = Screen(key: "me", path: "/api/app/me")
}
