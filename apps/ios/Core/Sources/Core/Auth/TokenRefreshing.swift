/// Trades a refresh token for a new pair.
public protocol TokenRefreshing: Sendable {
    func refresh(_ refreshToken: String) async throws(RefreshFailure) -> TokenGrant
}
