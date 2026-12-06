import Core
import Testing

/// The adapter's setup; its Keychain round trip runs in the app's tests on
/// the simulator, where the entitlements are.
struct ValetTokenStoreTests {
    @Test(arguments: ["", "no-dot", ".es.tvseri.app", "DKH28E327P."])
    func aMalformedAccessGroupIsRefused(_ group: String) {
        #expect(ValetTokenStore(accessGroup: group) == nil)
    }

    @Test func aTeamPrefixedGroupIsAccepted() {
        #expect(ValetTokenStore(accessGroup: "DKH28E327P.es.tvseri.app") != nil)
    }
}
