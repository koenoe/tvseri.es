/// `GET /api/app/me/username-check`: the web form's hint for a draft
/// username, worded by the server so its slug rule ("“rae-rivers” works")
/// is the API's own.
public struct UsernameCheck: Decodable, Sendable, Equatable {
    public enum Tone: String, OpenEnum {
        case bad
        case neutral
        case ok
        case unknown
    }

    public var canSave: Bool
    public var message: String
    public var tone: Tone

    public init(canSave: Bool, message: String, tone: Tone) {
        self.canSave = canSave
        self.message = message
        self.tone = tone
    }
}
