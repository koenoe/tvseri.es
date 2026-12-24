import Core
import Foundation
import Pulse
import Testing

/// Pulse, the in-app network and log console, for internal builds only.
struct InternalConsoleTests {
    @Test(arguments: [
        ("YES", true),
        ("NO", false),
        ("", false),
        ("$(TVS_INTERNAL_CONSOLE)", false),
    ])
    func startsOnlyWhenTheBuildSaysSo(_ value: String, _ expected: Bool) {
        #expect(InternalConsole.isEnabled(["TVSInternalConsole": value]) == expected)
    }

    @Test func aBuildWithoutTheSwitchNeverStartsIt() {
        #expect(!InternalConsole.isEnabled([:]))
        #expect(!InternalConsole.isEnabled(nil))
    }

    @Test func itsLogHoldsNoAuthorizationHeaderOrTokenBody() async throws {
        let server = FakeServer()
        let store = try LoggerStore(storeURL: URL(filePath: "/dev/null"), options: [.inMemory, .synchronous])
        let logger = InternalConsole.networkLogger(store: store, authHost: FakeServer.authHost)
        let transport = URLSessionTransport(configuration: StubURLProtocol.configuration(for: server), logger: logger)
        let tokens = InMemoryTokenStore()
        let session = AuthSession(store: tokens, refresher: AuthServer(host: FakeServer.authHost, transport: transport))
        let client = APIClient(host: FakeServer.apiHost, info: ClientInfo(version: "42"), session: session, transport: transport, integrity: HeldAppToken())
        let old = await server.issuePair()
        try tokens.write(Tokens(accessToken: old.access, refreshToken: old.refresh, expiresAt: .now - 60))

        _ = try await client.get("/api/app/me") // refreshes, then asks with the new token
        let new = try #require(try tokens.read())

        let tasks = try store.tasks()
        #expect(!tasks.isEmpty)
        let logged = tasks.map(Self.everything).joined(separator: "\n")
        for secret in [old.access, old.refresh, new.accessToken, new.refreshToken, HeldAppToken.token] {
            #expect(!logged.contains(secret), "\(secret) is in the log")
        }
    }

    @Test func itsLogHoldsNoStreamingSessionPlexURLOrAppToken() async throws {
        let h = Harness()
        try await h.signIn()
        let store = try LoggerStore(storeURL: URL(filePath: "/dev/null"), options: [.inMemory, .synchronous])
        let logger = InternalConsole.networkLogger(store: store, authHost: FakeServer.authHost)
        let transport = URLSessionTransport(configuration: StubURLProtocol.configuration(for: h.server), logger: logger)
        let session = AuthSession(store: h.store, refresher: AuthServer(host: FakeServer.authHost, transport: transport))
        let client = APIClient(host: FakeServer.apiHost, info: ClientInfo(version: "42"), session: session, transport: transport)

        _ = try await client.post("/api/app/me/connections/netflix/link", json: ["value": "session-secret"])
        _ = try await client.post("/api/app/me/plex/url")
        _ = try await client.post("/api/app/attest/verify")
        _ = try await client.get("/api/app/me/connections/netflix")

        #expect(try store.tasks().compactMap(\.url).map { URL(string: $0)?.path() } == ["/api/app/me/connections/netflix"])
    }

    /// Every text the console could show for a task: URLs, headers, bodies.
    private static func everything(_ task: NetworkTaskEntity) -> String {
        [
            task.url,
            task.originalRequest?.httpHeaders,
            task.currentRequest?.httpHeaders,
            task.response?.httpHeaders,
            task.requestBody?.data.flatMap { String(data: $0, encoding: .utf8) },
            task.responseBody?.data.flatMap { String(data: $0, encoding: .utf8) },
        ]
        .compactMap(\.self)
        .joined(separator: "\n")
    }
}

/// An install that already earned its app token.
private struct HeldAppToken: AppTokenProviding {
    static let token = "app-token-of-this-install"

    func currentToken() async -> String? { Self.token }
    func renew(rejected _: String?) async -> String? { nil }
}
