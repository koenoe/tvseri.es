import Foundation

/// What the token endpoint answered: the new pair and how long the access
/// token lasts.
public struct TokenGrant: Sendable, Equatable {
    public var accessToken: String
    public var refreshToken: String
    public var expiresIn: TimeInterval

    public init(accessToken: String, refreshToken: String, expiresIn: TimeInterval) {
        self.accessToken = accessToken
        self.refreshToken = refreshToken
        self.expiresIn = expiresIn
    }
}
