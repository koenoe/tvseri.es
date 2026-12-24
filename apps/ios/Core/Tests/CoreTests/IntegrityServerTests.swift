@testable import Core
import Foundation
import Testing

/// The attest routes as the app calls them, against the server's own
/// answers (`contract/app/attest-*`, `contract/app/error`) and a later
/// server's (`contract/app-future`).
struct IntegrityServerTests {
    let server = FakeServer()

    var integrity: IntegrityServer {
        IntegrityServer(host: FakeServer.apiHost, info: ClientInfo(version: "42"), transport: server)
    }

    func answer(_ status: Int, _ fixture: String) async throws {
        let body = try Contract.data(fixture)
        await server.answerAPI { _ in (status, [:], body) }
    }

    @Test(arguments: ["app/attest-challenge/challenge.json", "app-future/attest-challenge/new-keys.json"])
    func readsAChallenge(_ fixture: String) async throws {
        try await answer(200, fixture)
        #expect(try await integrity.challenge() == "header.claims.signature")
    }

    @Test(arguments: ["app/attest-token/token.json", "app-future/attest-token/new-keys.json"])
    func readsAnAppTokenAndItsLife(_ fixture: String) async throws {
        try await answer(200, fixture)
        let token = try await integrity.refresh(keyId: "key", assertion: Data([1, 2]), challenge: "c")
        #expect(token == AppToken(token: "header.claims.signature", expiresIn: 3600))
    }

    @Test func sendsTheProofAsStandardBase64WithTheBuildHeadersAndNoBearer() async throws {
        try await answer(200, "app/attest-token/token.json")
        _ = try await integrity.verify(keyId: "k+/=", attestation: Data([0xFB, 0xFF]), challenge: "c.d.e")

        let request = try #require(await server.requests.last)
        #expect(request.url?.path() == "/api/app/attest/verify")
        #expect(request.httpMethod == "POST")
        #expect(request.value(forHTTPHeaderField: "x-client-platform") == "ios")
        #expect(request.value(forHTTPHeaderField: "x-client-version") == "42")
        #expect(request.value(forHTTPHeaderField: "Authorization") == nil)
        #expect(request.value(forHTTPHeaderField: "x-app-token") == nil)
        let body = try JSONDecoder().decode([String: String].self, from: try #require(request.httpBody))
        #expect(body == ["attestation": "+/8=", "challenge": "c.d.e", "keyId": "k+/="])
    }

    @Test func integrityRefusedIsARefusalOfTheKey() async throws {
        try await answer(401, "app/error/integrity-refused.json")
        await #expect(throws: IntegrityServerFailure.refused) {
            try await integrity.verify(keyId: "k", attestation: Data(), challenge: "c")
        }
    }

    @Test(arguments: [(502, "app/error/failed.json"), (426, "app/error/upgrade-required.json"), (401, "app/error/unauthorized.json")])
    func anyOtherAnswerKeepsTheKeyForLater(_ status: Int, _ fixture: String) async throws {
        try await answer(status, fixture)
        await #expect(throws: IntegrityServerFailure.unavailable) {
            try await integrity.refresh(keyId: "k", assertion: Data(), challenge: "c")
        }
    }
}
