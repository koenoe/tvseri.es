import Core
import Foundation
import Testing

/// A reinstall must not come up signed in with the last install's Keychain
/// item.
struct FirstLaunchTests {
    private func defaults() -> UserDefaults {
        let name = "first-launch-\(UUID().uuidString)"
        let defaults = UserDefaults(suiteName: name)!
        defaults.removePersistentDomain(forName: name)
        return defaults
    }

    private let stale = Tokens(accessToken: "a", refreshToken: "r", expiresAt: .distantFuture)

    @Test func theFirstLaunchOfAnInstallClearsAStalePair() throws {
        let store = InMemoryTokenStore(stale)

        FirstLaunch.clearStaleSession(tokens: store, defaults: defaults())

        #expect(try store.read() == nil)
    }

    @Test func laterLaunchesKeepTheSession() throws {
        let store = InMemoryTokenStore()
        let defaults = defaults()
        FirstLaunch.clearStaleSession(tokens: store, defaults: defaults)
        try store.write(stale) // signed in since

        FirstLaunch.clearStaleSession(tokens: store, defaults: defaults)

        #expect(try store.read() == stale)
    }

    @Test func aLockedKeychainTriesAgainOnTheNextLaunch() throws {
        let store = InMemoryTokenStore(stale)
        let defaults = defaults()
        store.isLocked = true

        FirstLaunch.clearStaleSession(tokens: store, defaults: defaults)
        store.isLocked = false
        #expect(try store.read() == stale)

        FirstLaunch.clearStaleSession(tokens: store, defaults: defaults)
        #expect(try store.read() == nil)
    }

    @Test func theFirstLaunchForgetsTheLastInstallsAppAttestKeyLaterLaunchesKeepTheirOwn() throws {
        let keys = InMemoryIntegrityKeyStore(IntegrityKey(keyId: "last-install", attested: true))
        let defaults = defaults()

        FirstLaunch.clearStaleSession(tokens: InMemoryTokenStore(), integrityKeys: keys, defaults: defaults)
        #expect(try keys.read() == nil)

        keys.write(IntegrityKey(keyId: "this-install", attested: true))
        FirstLaunch.clearStaleSession(tokens: InMemoryTokenStore(), integrityKeys: keys, defaults: defaults)
        #expect(try keys.read() == IntegrityKey(keyId: "this-install", attested: true))
    }
}
