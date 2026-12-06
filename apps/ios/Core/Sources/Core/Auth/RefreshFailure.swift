public enum RefreshFailure: Error, Sendable, Equatable {
    /// The auth server refused the refresh token (OAuth `invalid_grant`): the
    /// session is over.
    case invalidGrant
    /// No verdict: offline, a timeout, a 5xx or 429, a firewall page, a
    /// malformed answer. The session stays.
    case unavailable
}
