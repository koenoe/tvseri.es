import Foundation

/// Hands out access tokens and refreshes them, one refresh at a time.
///
/// The rules are the web's and the dashboard's (`auth-session.ts`):
/// - refresh when under 60 s are left (`SESSION_REFRESH_THRESHOLD`);
/// - every caller shares the refresh in flight, so concurrent 401s refresh once;
/// - only `invalid_grant` signs out; any other failure keeps the session;
/// - a rotated pair is written to the store before anyone uses it, so an app
///   suspended right after a refresh never comes back holding a spent token;
/// - the exchange and that write run inside one background activity, so iOS
///   doesn't suspend the app between the rotation and the write. Should it
///   still, the auth server's reuse window answers the spent token with the
///   same successor for 5 minutes.
public actor AuthSession {
    /// Refresh this long before the access token runs out.
    public static let refreshThreshold: TimeInterval = 60

    private let store: any TokenStore
    private let refresher: any TokenRefreshing
    private let now: @Sendable () -> Date
    private let background: any BackgroundActivity
    /// Runs when the auth server ends the session (`invalid_grant`), before
    /// the caller hears `.signedOut`: the app's one `endSession()`.
    private let onEnd: @Sendable () async -> Void
    /// The pair in use; read from the store when empty.
    private var current: Tokens?
    /// The refresh in flight. Stored rather than flagged: an actor is
    /// re-entrant across `await`, so a flag can't make callers wait for it.
    private var inflight: Task<Result<Tokens, AuthError>, Never>?

    public init(
        store: any TokenStore,
        refresher: any TokenRefreshing,
        now: @escaping @Sendable () -> Date = Date.init,
        background: any BackgroundActivity = ForegroundOnly(),
        onEnd: @escaping @Sendable () async -> Void = {}
    ) {
        self.store = store
        self.refresher = refresher
        self.now = now
        self.background = background
        self.onEnd = onEnd
    }

    /// Starts a session with the sign-in's first pair, stored before it is
    /// used. `false` when the Keychain refused it: a session that wouldn't
    /// survive the next launch isn't started.
    public func begin(_ grant: TokenGrant) -> Bool {
        let tokens = Tokens(
            accessToken: grant.accessToken,
            refreshToken: grant.refreshToken,
            expiresAt: now().addingTimeInterval(grant.expiresIn)
        )
        inflight?.cancel()
        inflight = nil
        do {
            try store.write(tokens)
        } catch {
            return false
        }
        current = tokens
        return true
    }

    /// The refresh token of the pair in use, for the sign-out's revoke.
    public func refreshToken() -> String? {
        (try? load())?.refreshToken
    }

    /// The access token of the pair in use as it is, for what a sign-out
    /// still says once the session has ended.
    func accessTokenInHand() -> String? {
        (try? load())?.accessToken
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

    /// Forgets the pair. Only the app's `endSession()` calls it, which also
    /// clears everything else the session left on the device.
    public func end() {
        inflight?.cancel()
        inflight = nil
        current = nil
        try? store.clear()
    }

    /// The API's word that the account was deleted (`AccountGone`): the
    /// session is over, with no refresh.
    public func accountGone() async {
        end()
        await onEnd()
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
        let result = await background.run("Refresh the session") {
            await self.rotate(tokens)
        }
        if case .failure(.signedOut) = result, !Task.isCancelled {
            await onEnd()
        }
        return result
    }

    private func rotate(_ tokens: Tokens) async -> Result<Tokens, AuthError> {
        let grant: TokenGrant
        do {
            grant = try await refresher.refresh(tokens.refreshToken)
        } catch .invalidGrant {
            return signedOut(after: tokens)
        } catch {
            return .failure(.unavailable)
        }
        // The session ended while this refresh was out: don't bring it back.
        // With a new one begun since, it is no verdict on that one.
        guard !Task.isCancelled else { return .failure(current == nil ? .signedOut : .unavailable) }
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
