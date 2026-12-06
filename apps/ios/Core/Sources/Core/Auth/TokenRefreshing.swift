import Foundation

/// Trades a refresh token for a new pair.
public protocol TokenRefreshing: Sendable {
    func refresh(_ refreshToken: String) async throws(RefreshFailure) -> TokenGrant
}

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

public enum RefreshFailure: Error, Sendable, Equatable {
    /// The auth server refused the refresh token (OAuth `invalid_grant`): the
    /// session is over.
    case invalidGrant
    /// No verdict: offline, a timeout, a 5xx or 429, a firewall page, a
    /// malformed answer. The session stays.
    case unavailable
}
