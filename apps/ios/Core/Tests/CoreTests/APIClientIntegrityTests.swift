import Core
import Foundation
import Synchronization
import Testing

/// The client's half of App Attest: the app token on every request, and a
/// 401 `IntegrityRequired` answered with one new token and one more try,
/// never a session refresh.
struct APIClientIntegrityTests {
    /// Hands out `held`, then `renewed` on a renewal (nil: none to be had).
    final class FakeAppTokens: AppTokenProviding {
        let held: String?
        let renewed: String?
        let renewals = Mutex<[String?]>([])

        init(held: String?, renewed: String?) {
            self.held = held
            self.renewed = renewed
        }

        func currentToken() async -> String? { held }

        func renew(rejected: String?) async -> String? {
            renewals.withLock { $0.append(rejected) }
            return renewed
        }
    }

    static let integrityRequired = Data(#"{"error":"IntegrityRequired"}"#.utf8)

    let server = FakeServer()

    func client(_ tokens: (any AppTokenProviding)?) async -> APIClient {
        let pair = await server.issuePair()
        let store = InMemoryTokenStore(.signedIn(pair))
        let session = AuthSession(store: store, refresher: AuthServer(host: FakeServer.authHost, transport: server))
        return APIClient(host: FakeServer.apiHost, info: ClientInfo(version: "42"), session: session, transport: server, integrity: tokens)
    }

    /// The API refuses any request whose app token isn't `accepted`.
    func enforce(accepting accepted: String?) async {
        await server.answerAPI { request in
            let sent = request.value(forHTTPHeaderField: "x-app-token")
            return sent != nil && sent == accepted ? (200, [:], Data("{}".utf8)) : (401, [:], Self.integrityRequired)
        }
    }

    func sentTokens() async -> [String?] {
        await server.requests.map { $0.value(forHTTPHeaderField: "x-app-token") }
    }

    @Test func everyRequestCarriesTheAppTokenHeldPublicReadsToo() async throws {
        let tokens = FakeAppTokens(held: "app-1", renewed: nil)
        let client = await client(tokens)
        await enforce(accepting: "app-1")

        _ = try await client.get("/api/app/me")
        _ = try await client.get("/api/app/search", access: .public)

        #expect(await sentTokens() == ["app-1", "app-1"])
        #expect(await server.tokenCalls == 0)
    }

    @Test func integrityRequiredGetsOneNewAppTokenAndOneMoreTryWithoutTouchingTheSession() async throws {
        let tokens = FakeAppTokens(held: "app-old", renewed: "app-new")
        let client = await client(tokens)
        await enforce(accepting: "app-new")

        let response = try await client.get("/api/app/me")

        #expect(response.status == 200)
        #expect(await sentTokens() == ["app-old", "app-new"])
        #expect(tokens.renewals.withLock { $0 } == ["app-old"])
        #expect(await server.tokenCalls == 0)
    }

    @Test func integrityRequiredTwiceFailsAsIntegrityRequired() async throws {
        let tokens = FakeAppTokens(held: nil, renewed: "app-still-refused")
        let client = await client(tokens)
        await enforce(accepting: "something-else")

        await #expect(throws: APIError.integrityRequired) {
            try await client.get("/api/app/me")
        }
        #expect(await sentTokens() == [nil, "app-still-refused"])
        #expect(await server.tokenCalls == 0)
    }

    @Test func noTokenToBeHadFailsAfterOneRequest() async throws {
        // An unsupported device while the server enforces
        let client = await client(FakeAppTokens(held: nil, renewed: nil))
        await enforce(accepting: "app-1")

        await #expect(throws: APIError.integrityRequired) {
            try await client.get("/api/app/home", access: .public)
        }
        #expect(await server.requests.count == 1)
    }

    @Test func withoutAppAttestTheClientSendsNoTokenAndStillNeverSpendsARefreshOnIntegrity() async throws {
        let client = await client(nil)
        await enforce(accepting: "app-1")

        await #expect(throws: APIError.integrityRequired) {
            try await client.get("/api/app/me")
        }
        #expect(await sentTokens() == [nil])
        #expect(await server.tokenCalls == 0)
    }
}

private extension Tokens {
    static func signedIn(_ pair: (access: String, refresh: String)) -> Tokens {
        Tokens(accessToken: pair.access, refreshToken: pair.refresh, expiresAt: .distantFuture)
    }
}
