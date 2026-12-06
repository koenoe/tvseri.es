import Foundation

/// Hands out access tokens and refreshes them, one refresh at a time.
///
/// The rules are the web's and the dashboard's (`auth-session.ts`):
/// - refresh when under 60 s are left (`SESSION_REFRESH_THRESHOLD`);
/// - every caller shares the refresh in flight, so concurrent 401s refresh once;
/// - only `invalid_grant` signs out; any other failure keeps the session;
/// - a rotated pair is written to the store before anyone uses it, so an app
///   suspended right after a refresh never comes back holding a spent token.
public actor AuthSession {
    /// Refresh this long before the access token runs out.
    public static let refreshThreshold: TimeInterval = 60

    private let store: any TokenStore
    private let refresher: any TokenRefreshing
    private let now: @Sendable () -> Date
    /// The pair in use; read from the store when empty.
    private var current: Tokens?
    /// The refresh in flight. Stored rather than flagged: an actor is
    /// re-entrant across `await`, so a flag can't make callers wait for it.
    private var inflight: Task<Result<Tokens, AuthError>, Never>?

    public init(store: any TokenStore, refresher: any TokenRefreshing, now: @escaping @Sendable () -> Date = Date.init) {
        self.store = store
        self.refresher = refresher
        self.now = now
    }

    /// A usable access token, refreshed first when under 60 s are left.
    public func accessToken() async throws(AuthError) -> String {
        if let inflight {
            return try await inflight.value.get().accessToken
        }
        let tokens = try load()
        if tokens.expiresAt.timeIntervalSince(now()) > Self.refreshThreshold {
            return tokens.accessToken
        }
        return try await refresh(tokens).accessToken
    }

    /// A new access token after the API refused `rejected`. Every request
    /// refused with the same token shares one refresh.
    public func renew(rejected: String) async throws(AuthError) -> String {
        if let inflight {
            let result = await inflight.value
            if case let .success(tokens) = result, tokens.accessToken == rejected {
                // The pair in flight was the one refused: ask again below.
            } else {
                return try result.get().accessToken
            }
        }
        let tokens = try load()
        if tokens.accessToken != rejected {
            // Already replaced by another caller's refresh.
            return tokens.accessToken
        }
        return try await refresh(tokens).accessToken
    }

    /// Forgets the pair: sign-out, account deletion and `AccountGone`.
    public func end() {
        inflight?.cancel()
        inflight = nil
        current = nil
        try? store.clear()
    }

    // MARK: Private

    private func load() throws(AuthError) -> Tokens {
        if let current { return current }
        let stored: Tokens?
        do {
            stored = try store.read()
        } catch {
            throw .unavailable
        }
        guard let stored else { throw .signedOut }
        current = stored
        return stored
    }

    private func refresh(_ tokens: Tokens) async throws(AuthError) -> Tokens {
        if let inflight {
            return try await inflight.value.get()
        }
        let task = Task { await self.exchange(tokens) }
        inflight = task
        let result = await task.value
        if inflight == task { inflight = nil }
        return try result.get()
    }

    private func exchange(_ tokens: Tokens) async -> Result<Tokens, AuthError> {
        let grant: TokenGrant
        do {
            grant = try await refresher.refresh(tokens.refreshToken)
        } catch .invalidGrant {
            return signedOut(after: tokens)
        } catch {
            return .failure(.unavailable)
        }
        // The session ended while this refresh was out: don't bring it back.
        guard !Task.isCancelled else { return .failure(.signedOut) }
        let next = Tokens(
            accessToken: grant.accessToken,
            refreshToken: grant.refreshToken,
            expiresAt: now().addingTimeInterval(grant.expiresIn)
        )
        // Store first. If the Keychain refuses the write, the pair is still
        // used from memory: dropping it would leave only the spent token.
        try? store.write(next)
        current = next
        return .success(next)
    }

    private func signedOut(after tokens: Tokens) -> Result<Tokens, AuthError> {
        if let stored = try? store.read(), stored.refreshToken != tokens.refreshToken {
            // Someone else saved a newer pair while this one was being refused.
            current = stored
            return .success(stored)
        }
        try? store.clear()
        current = nil
        return .failure(.signedOut)
    }
}
