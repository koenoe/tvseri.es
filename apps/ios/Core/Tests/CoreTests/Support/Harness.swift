import Core
import Foundation

/// The client stack wired to a fake server, an in-memory token store and a
/// hand-moved clock.
struct Harness {
    let server = FakeServer()
    let store = InMemoryTokenStore()
    let clock = TestClock()
    let session: AuthSession
    let client: APIClient

    init() {
        let clock = clock
        let now: @Sendable () -> Date = { clock.now }
        session = AuthSession(
            store: store,
            refresher: OpenAuthTokenEndpoint(host: FakeServer.authHost, transport: server),
            now: now
        )
        client = APIClient(
            host: FakeServer.apiHost,
            info: ClientInfo(version: "42"),
            session: session,
            transport: server,
            now: now
        )
    }

    /// Signs in with a pair the server issued, its access token valid for
    /// `validFor` seconds from the test clock's now.
    @discardableResult
    func signIn(validFor: TimeInterval = 3600, accessValid: Bool = true) async throws -> Tokens {
        let pair = await server.issuePair(accessValid: accessValid)
        let tokens = Tokens(accessToken: pair.access, refreshToken: pair.refresh, expiresAt: clock.now + validFor)
        try store.write(tokens)
        return tokens
    }
}
