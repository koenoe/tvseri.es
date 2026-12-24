@testable import Core
import Foundation
import Testing

/// A reinstall must not come up signed in with the last install's Keychain
/// item.
struct FirstLaunchTests {
    private let stale = Tokens(accessToken: "a", refreshToken: "r", expiresAt: .distantFuture)

    @Test func theFirstLaunchOfAnInstallClearsAStalePair() throws {
        let store = InMemoryTokenStore(stale)

        FirstLaunch.clearStaleSession(tokens: store, defaults: MemoryDefaults())

        #expect(try store.read() == nil)
    }

    @Test func laterLaunchesKeepTheSession() throws {
        let store = InMemoryTokenStore()
        let defaults = MemoryDefaults()
        FirstLaunch.clearStaleSession(tokens: store, defaults: defaults)
        try store.write(stale) // signed in since

        FirstLaunch.clearStaleSession(tokens: store, defaults: defaults)

        #expect(try store.read() == stale)
    }

    @Test func aLockedKeychainTriesAgainOnTheNextLaunch() throws {
        let store = InMemoryTokenStore(stale)
        let defaults = MemoryDefaults()
        store.isLocked = true

        FirstLaunch.clearStaleSession(tokens: store, defaults: defaults)
        store.isLocked = false
        #expect(try store.read() == stale)

        FirstLaunch.clearStaleSession(tokens: store, defaults: defaults)
        #expect(try store.read() == nil)
    }

    @Test func theFirstLaunchForgetsTheLastInstallsAppAttestKeyLaterLaunchesKeepTheirOwn() throws {
        let keys = InMemoryIntegrityKeyStore(IntegrityKey(keyId: "last-install", attested: true))
        let defaults = MemoryDefaults()

        FirstLaunch.clearStaleSession(tokens: InMemoryTokenStore(), integrityKeys: keys, defaults: defaults)
        #expect(try keys.read() == nil)

        keys.write(IntegrityKey(keyId: "this-install", attested: true))
        FirstLaunch.clearStaleSession(tokens: InMemoryTokenStore(), integrityKeys: keys, defaults: defaults)
        #expect(try keys.read() == IntegrityKey(keyId: "this-install", attested: true))
    }
}
