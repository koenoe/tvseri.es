import Foundation

/// The signed-in pair, with the moment the access token stops being usable.
public struct Tokens: Codable, Sendable, Equatable {
    public var accessToken: String
    public var refreshToken: String
    /// The time the answer arrived plus `expires_in`: the device's clock against
    /// itself, never against the token's `exp` (a skewed clock can't sign out).
    public var expiresAt: Date

    public init(accessToken: String, refreshToken: String, expiresAt: Date) {
        self.accessToken = accessToken
        self.refreshToken = refreshToken
        self.expiresAt = expiresAt
    }
}
