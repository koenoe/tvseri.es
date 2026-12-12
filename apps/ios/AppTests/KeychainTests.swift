import Core
import Foundation
import Testing

/// The real Keychain adapter, once, inside the app (its entitlements carry the
/// access group). `swift test` uses the in-memory adapter instead.
@Suite(.serialized)
struct KeychainTests {
    private let store: ValetTokenStore

    init() throws {
        let configuration = try #require(AppConfiguration(Bundle.main.infoDictionary))
        store = try #require(ValetTokenStore(accessGroup: configuration.keychainGroup))
        try store.clear()
    }

    @Test func writesReadsAndClearsThePairInTheAppsAccessGroup() throws {
        let tokens = Tokens(accessToken: "access", refreshToken: "refresh", expiresAt: Date(timeIntervalSince1970: 1_800_000_000))

        #expect(try store.read() == nil)
        try store.write(tokens)
        #expect(try store.read() == tokens)

        let rotated = Tokens(accessToken: "access-2", refreshToken: "refresh-2", expiresAt: tokens.expiresAt + 86_400)
        try store.write(rotated)
        #expect(try store.read() == rotated)

        try store.clear()
        #expect(try store.read() == nil)
    }

    @Test func clearingWhenNothingIsStoredIsFine() throws {
        try store.clear()
        try store.clear()
        #expect(try store.read() == nil)
    }
}
