/// `GET /api/app/me`: the signed-in member. Unknown keys are ignored, so the
/// server can add fields without breaking this build.
public struct Me: Decodable, Sendable, Equatable {
    public var id: String
    public var username: String
    public var name: String?
    public var email: String?
    /// ISO country code; services and dates follow it.
    public var region: String

    public init(id: String, username: String, name: String?, email: String?, region: String) {
        self.id = id
        self.username = username
        self.name = name
        self.email = email
        self.region = region
    }
}

extension Screen where Value == Me {
    public static let me = Screen(key: "me", path: "/api/app/me")
}
