@testable import Core
import Foundation
import Synchronization

/// The Secure Enclave and Apple's attest server as the tests script them.
final class FakeAppAttest: AppAttesting {
    struct State {
        var isSupported = true
        var generated: [String] = []
        /// Every attestKey call: the key and the hash it was made over.
        var attestCalls: [(keyId: String, hash: Data)] = []
        var assertCalls: [(keyId: String, hash: Data)] = []
        /// Answers to the next attestKey calls, in order; then success.
        var attestFailures: [AppAttestFailure] = []
        var assertFailures: [AppAttestFailure] = []
    }

    let state = Mutex(State())

    var isSupported: Bool { state.withLock { $0.isSupported } }

    func generateKey() async throws(AppAttestFailure) -> String {
        state.withLock { state in
            let keyId = "key-\(state.generated.count + 1)"
            state.generated.append(keyId)
            return keyId
        }
    }

    func attestKey(_ keyId: String, clientDataHash: Data) async throws(AppAttestFailure) -> Data {
        let failure = state.withLock { state -> AppAttestFailure? in
            state.attestCalls.append((keyId, clientDataHash))
            return state.attestFailures.isEmpty ? nil : state.attestFailures.removeFirst()
        }
        if let failure { throw failure }
        return Data("attestation of \(keyId)".utf8)
    }

    func generateAssertion(_ keyId: String, clientDataHash: Data) async throws(AppAttestFailure) -> Data {
        let failure = state.withLock { state -> AppAttestFailure? in
            state.assertCalls.append((keyId, clientDataHash))
            return state.assertFailures.isEmpty ? nil : state.assertFailures.removeFirst()
        }
        if let failure { throw failure }
        return Data("assertion by \(keyId)".utf8)
    }
}

/// The server's attest routes as the tests script them.
final class FakeIntegrityServer: IntegrityServing {
    struct State {
        var challenges = 0
        var verified: [(keyId: String, challenge: String)] = []
        var refreshed: [(keyId: String, challenge: String)] = []
        var verifyFailures: [IntegrityServerFailure] = []
        var refreshFailures: [IntegrityServerFailure] = []
        var tokens = 0
    }

    let state = Mutex(State())

    func challenge() async throws(IntegrityServerFailure) -> String {
        state.withLock { state in
            state.challenges += 1
            return "challenge-\(state.challenges)"
        }
    }

    func verify(keyId: String, attestation _: Data, challenge: String) async throws(IntegrityServerFailure) -> AppToken {
        try state.withLock { state throws(IntegrityServerFailure) in
            state.verified.append((keyId, challenge))
            if !state.verifyFailures.isEmpty { throw state.verifyFailures.removeFirst() }
            state.tokens += 1
            return AppToken(token: "token-\(state.tokens)", expiresIn: 3600)
        }
    }

    func refresh(keyId: String, assertion _: Data, challenge: String) async throws(IntegrityServerFailure) -> AppToken {
        try state.withLock { state throws(IntegrityServerFailure) in
            state.refreshed.append((keyId, challenge))
            if !state.refreshFailures.isEmpty { throw state.refreshFailures.removeFirst() }
            state.tokens += 1
            return AppToken(token: "token-\(state.tokens)", expiresIn: 3600)
        }
    }
}

/// The pauses `AppIntegrity` asked for, without waiting.
final class RecordedPauses: Sendable {
    let pauses = Mutex<[Duration]>([])

    var recorded: [Duration] { pauses.withLock { $0 } }

    func pause(_ duration: Duration) async {
        pauses.withLock { $0.append(duration) }
    }
}
