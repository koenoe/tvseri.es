import Core
import CryptoKit
import Foundation
import Synchronization
import Testing

/// App Attest on the device: one attestation per install, then assertions
/// for every new app token, Apple's error rules, and never in the way of a
/// request.
struct AppIntegrityTests {
    let attest = FakeAppAttest()
    let server = FakeIntegrityServer()
    let keys = InMemoryIntegrityKeyStore()
    let clock = TestClock()
    let pauses = RecordedPauses()

    func integrity() -> AppIntegrity {
        let clock = clock
        let pauses = pauses
        return AppIntegrity(attest: attest, keys: keys, server: server, now: { clock.now }, pause: { await pauses.pause($0) })
    }

    static func hash(_ challenge: String) -> Data {
        Data(SHA256.hash(data: Data(challenge.utf8)))
    }

    @Test func theFirstLaunchAttestsANewKeyOverTheChallengesHashAndHoldsItsToken() async throws {
        let integrity = integrity()
        await integrity.prepare()

        let state = attest.state.withLock { $0 }
        #expect(state.generated == ["key-1"])
        #expect(state.attestCalls.map(\.keyId) == ["key-1"])
        // SHA-256 of the challenge's UTF-8 bytes, as the server hashes it
        #expect(state.attestCalls.first?.hash == Self.hash("challenge-1"))
        #expect(server.state.withLock { $0.verified.map(\.challenge) } == ["challenge-1"])
        #expect(try keys.read() == IntegrityKey(keyId: "key-1", attested: true))
        #expect(await integrity.currentToken() == "token-1")
    }

    @Test func aNewTokenComesFromAnAssertionByTheSameKeyNeverANewKey() async {
        keys.write(IntegrityKey(keyId: "key-9", attested: true))
        let integrity = integrity()

        #expect(await integrity.renew(rejected: nil) == "token-1")

        let state = attest.state.withLock { $0 }
        #expect(state.generated.isEmpty)
        #expect(state.attestCalls.isEmpty)
        #expect(state.assertCalls.map(\.keyId) == ["key-9"])
        #expect(state.assertCalls.first?.hash == Self.hash("challenge-1"))
        #expect(server.state.withLock { $0.refreshed.map(\.keyId) } == ["key-9"])
    }

    @Test func aTokenAboutToRunOutIsStillSentWhileTheNextOneIsFetched() async throws {
        let integrity = integrity()
        await integrity.prepare()
        clock.advance(by: 3600 - 5 * 60)

        #expect(await integrity.currentToken() == "token-1")
        // The background refresh lands
        try await waitUntil { server.state.withLock { $0.refreshed.count } == 1 }
        try await waitUntil { await integrity.currentToken() == "token-2" }

        clock.advance(by: 3600)
        #expect(await integrity.currentToken() == nil)
    }

    @Test func appleServerUnavailableRetriesWithTheSameKeyAndHashAfterGrowingPauses() async {
        attest.state.withLock { $0.attestFailures = [.serverUnavailable, .serverUnavailable] }
        let integrity = integrity()

        #expect(await integrity.renew(rejected: nil) == "token-1")

        let calls = attest.state.withLock { $0.attestCalls }
        #expect(calls.map(\.keyId) == ["key-1", "key-1", "key-1"])
        #expect(Set(calls.map(\.hash)).count == 1)
        #expect(pauses.recorded == [.seconds(2), .seconds(8)])
        #expect(attest.state.withLock { $0.generated.count } == 1)
    }

    @Test func appleServerStillUnavailableKeepsTheKeyForALaterTryAndWaitsBeforeIt() async throws {
        attest.state.withLock { $0.attestFailures = Array(repeating: .serverUnavailable, count: 4) }
        let integrity = integrity()

        #expect(await integrity.renew(rejected: nil) == nil)
        #expect(try keys.read() == IntegrityKey(keyId: "key-1", attested: false))

        // Cooling down: no new attempt yet
        #expect(await integrity.renew(rejected: nil) == nil)
        #expect(attest.state.withLock { $0.attestCalls.count } == 4)

        clock.advance(by: 5 * 60 + 1)
        #expect(await integrity.renew(rejected: nil) == "token-1")
        #expect(attest.state.withLock { $0.generated } == ["key-1"])
        #expect(try keys.read() == IntegrityKey(keyId: "key-1", attested: true))
    }

    @Test func aKeyThatNoLongerWorksAfterAReinstallIsDroppedAndANewOneAttested() async throws {
        // The Keychain outlived the app; the Secure Enclave key didn't
        keys.write(IntegrityKey(keyId: "key-old", attested: true))
        attest.state.withLock { $0.assertFailures = [.invalidKey] }
        let integrity = integrity()

        #expect(await integrity.renew(rejected: nil) == "token-1")

        #expect(attest.state.withLock { $0.generated } == ["key-1"])
        #expect(try keys.read() == IntegrityKey(keyId: "key-1", attested: true))
    }

    @Test func aKeyTheServerRefusesIsDroppedAndANewOneAttested() async throws {
        keys.write(IntegrityKey(keyId: "key-old", attested: true))
        server.state.withLock { $0.refreshFailures = [.refused] }
        let integrity = integrity()

        #expect(await integrity.renew(rejected: nil) == "token-1")
        #expect(try keys.read() == IntegrityKey(keyId: "key-1", attested: true))
    }

    @Test func aKeyAppleAttestedButOurServerNeverTookIsReplacedInTheSameFlight() async throws {
        // Apple attested key-1, then our server was away: attesting key-1 again fails
        server.state.withLock { $0.verifyFailures = [.unavailable] }
        let integrity = integrity()
        #expect(await integrity.renew(rejected: nil) == nil)
        #expect(try keys.read() == IntegrityKey(keyId: "key-1", attested: false))
        attest.state.withLock { $0.attestFailures = [.invalidKey] }
        clock.advance(by: 5 * 60 + 1)

        #expect(await integrity.renew(rejected: nil) == "token-1")
        #expect(attest.state.withLock { $0.generated } == ["key-1", "key-2"])
        #expect(try keys.read() == IntegrityKey(keyId: "key-2", attested: true))
    }

    /// The Keychain can't answer (before the device's first unlock): no
    /// verdict on the key it holds, so nothing takes its place.
    @Test func aKeychainThatCannotAnswerKeepsItsKeyAndMakesNoNewOne() async throws {
        keys.write(IntegrityKey(keyId: "key-9", attested: true))
        keys.isLocked = true
        let integrity = integrity()

        #expect(await integrity.renew(rejected: nil) == nil)
        #expect(attest.state.withLock { $0.generated.isEmpty })

        keys.isLocked = false
        #expect(try keys.read() == IntegrityKey(keyId: "key-9", attested: true))
        clock.advance(by: 5 * 60 + 1)
        #expect(await integrity.renew(rejected: nil) == "token-1")
        #expect(attest.state.withLock { $0.assertCalls.map(\.keyId) } == ["key-9"])
    }

    @Test func anAttestErrorOtherThanServerUnavailableDropsTheKey() async throws {
        attest.state.withLock { $0.attestFailures = [.invalidKey] }
        let integrity = integrity()

        #expect(await integrity.renew(rejected: nil) == nil)
        #expect(try keys.read() == nil)
    }

    @Test func anUnsupportedDeviceSendsNoTokenAndAsksNoOne() async {
        attest.state.withLock { $0.isSupported = false }
        let integrity = integrity()

        await integrity.prepare()
        #expect(await integrity.currentToken() == nil)
        #expect(await integrity.renew(rejected: nil) == nil)
        #expect(server.state.withLock { $0.challenges } == 0)
        #expect(attest.state.withLock { $0.generated.isEmpty })
    }

    @Test func concurrentRenewalsShareOneFlight() async {
        let integrity = integrity()

        async let first = integrity.renew(rejected: nil)
        async let second = integrity.renew(rejected: nil)
        let tokens = await [first, second]

        #expect(tokens == ["token-1", "token-1"])
        #expect(attest.state.withLock { $0.generated.count } == 1)
        #expect(server.state.withLock { $0.verified.count } == 1)
    }

    @Test func aRefusedTokenAlreadyReplacedIsNotRenewedAgain() async {
        let integrity = integrity()
        let first = await integrity.renew(rejected: nil)
        let renewed = await integrity.renew(rejected: first)
        #expect(renewed == "token-2")
        #expect(await integrity.renew(rejected: first) == "token-2")
        #expect(server.state.withLock { $0.tokens } == 2)
    }
}

/// Polls `condition` for up to a second: a background flight landing.
func waitUntil(_ condition: @Sendable () async -> Bool) async throws {
    for _ in 0..<100 {
        if await condition() { return }
        try await Task.sleep(for: .milliseconds(10))
    }
    Issue.record("condition never held")
}
