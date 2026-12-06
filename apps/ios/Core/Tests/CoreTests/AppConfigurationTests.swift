import Core
import Testing

/// What the build's Info.plist tells the app (set by Config/*.xcconfig).
struct AppConfigurationTests {
    private let info: [String: Any] = [
        "TVSAPIHost": "www.tvseri.es",
        "TVSAuthHost": "auth.tvseri.es",
        "TVSKeychainGroup": "DKH28E327P.es.tvseri.app",
        "TVSInternalConsole": "NO",
        "CFBundleVersion": "7",
    ]

    @Test func readsTheBuildsSettings() throws {
        let configuration = try #require(AppConfiguration(info))

        #expect(configuration.apiHost == "www.tvseri.es")
        #expect(configuration.authHost == "auth.tvseri.es")
        #expect(configuration.keychainGroup == "DKH28E327P.es.tvseri.app")
        #expect(configuration.client == ClientInfo(version: "7"))
        #expect(!configuration.startsInternalConsole)
    }

    @Test(arguments: ["TVSAPIHost", "TVSAuthHost", "TVSKeychainGroup", "CFBundleVersion"])
    func aMissingSettingIsAMisconfiguredBuild(_ key: String) {
        var info = info
        info[key] = nil
        #expect(AppConfiguration(info) == nil)
    }

    @Test func anUnexpandedBuildSettingIsAMisconfiguredBuild() {
        var info = info
        info["TVSAPIHost"] = "$(TVS_API_HOST)"
        #expect(AppConfiguration(info) == nil)
    }
}
