import Artwork
import Core
import Foundation
import Testing
@testable import tvseries

/// What App Store Connect and the App Review checks need from the built app.
struct BuildTests {
    @Test func thePrivacyManifestIsAtTheBundleRootAndDeclaresEveryRequiredReasonAPI() throws {
        let url = try #require(Bundle.main.url(forResource: "PrivacyInfo", withExtension: "xcprivacy"))
        #expect(url.deletingLastPathComponent().standardizedFileURL == Bundle.main.bundleURL.standardizedFileURL)

        let manifest = try #require(
            PropertyListSerialization.propertyList(from: Data(contentsOf: url), format: nil) as? [String: Any]
        )
        #expect(manifest["NSPrivacyTracking"] as? Bool == false)
        #expect((manifest["NSPrivacyTrackingDomains"] as? [String])?.isEmpty == true)
        let apis = try #require(manifest["NSPrivacyAccessedAPITypes"] as? [[String: Any]])
        let reasons = Dictionary(uniqueKeysWithValues: apis.compactMap { api in
            (api["NSPrivacyAccessedAPIType"] as? String).map { ($0, api["NSPrivacyAccessedAPITypeReasons"] as? [String] ?? []) }
        })
        #expect(reasons == [
            // @AppStorage and Pulse's settings
            "NSPrivacyAccessedAPICategoryUserDefaults": ["CA92.1"],
            // Pulse's log sweep (its own manifest isn't shipped by SwiftPM)
            "NSPrivacyAccessedAPICategoryFileTimestamp": ["C617.1"],
        ])

        // The same answers as App Store Connect's privacy questions: linked to
        // the member or not, by purpose, and nothing used to track
        let collected = try #require(manifest["NSPrivacyCollectedDataTypes"] as? [[String: Any]])
        #expect(collected.allSatisfy { $0["NSPrivacyCollectedDataTypeTracking"] as? Bool == false })
        let declared = Dictionary(uniqueKeysWithValues: collected.compactMap { entry -> (String, String)? in
            guard let kind = entry["NSPrivacyCollectedDataType"] as? String,
                  let linked = entry["NSPrivacyCollectedDataTypeLinked"] as? Bool,
                  let purposes = entry["NSPrivacyCollectedDataTypePurposes"] as? [String]
            else { return nil }
            let short = kind.replacingOccurrences(of: "NSPrivacyCollectedDataType", with: "")
            let purpose = purposes.map { $0.replacingOccurrences(of: "NSPrivacyCollectedDataTypePurpose", with: "") }
            return (short, "\(linked ? "linked" : "unlinked") \(purpose.joined(separator: ","))")
        })
        #expect(declared == [
            "EmailAddress": "linked AppFunctionality",
            "Name": "linked AppFunctionality",
            "UserID": "linked AppFunctionality",
            "OtherUserContent": "linked AppFunctionality",
            // A connected streaming service's session, encrypted
            "OtherDataTypes": "linked AppFunctionality",
            "CoarseLocation": "linked AppFunctionality",
            // App Attest's per-install key, kept without the account
            "DeviceID": "unlinked AppFunctionality",
            // the request logs: path with searches, timing, app version
            "SearchHistory": "unlinked Analytics",
            "ProductInteraction": "unlinked Analytics",
            "PerformanceData": "unlinked Analytics",
        ])
    }

    @Test func declaresNoNonExemptEncryption() {
        #expect(Bundle.main.object(forInfoDictionaryKey: "ITSAppUsesNonExemptEncryption") as? Bool == false)
    }

    @Test func launchScreenUsesGroundColor() throws {
        let launch = try #require(Bundle.main.object(forInfoDictionaryKey: "UILaunchScreen") as? [String: Any])
        #expect(launch["UIColorName"] as? String == "Ground")
    }

    @Test func enablesProMotionFrameRates() {
        #expect(Bundle.main.object(forInfoDictionaryKey: "CADisableMinimumFrameDurationOnPhone") as? Bool == true)
    }

    @Test @MainActor func splashPrewarmSelectsCriticalHeroAndBackgroundItems() async throws {
        let model = DemoServices.model(.signedIn)
        let home = try await model.load(.home)
        await model.homeViewer.load(model: model)
        let me = model.homeViewer.resolvedHomeMe(model: model)

        let critical = LaunchSplashPrewarm.criticalItems(home: home, me: me, pose: .tall, displayScale: 3)
        let background = LaunchSplashPrewarm.backgroundItems(home: home, me: me, pose: .tall, displayScale: 3)

        #expect(critical.contains { $0.slot == .hero })
        #expect(critical.contains { $0.slot == .ambient })
        #expect(!background.isEmpty)
        #expect(LaunchSplashPrewarm.criticalItems(home: .placeholder, me: nil, pose: .tall, displayScale: 3).isEmpty)
        #expect(LaunchSplashPrewarm.backgroundItems(home: nil, me: nil, pose: .tall, displayScale: 3).isEmpty)
    }

    @Test func everyBuildSettingTheAppReadsIsFilledIn() throws {
        let configuration = try #require(AppConfiguration(Bundle.main.infoDictionary))
        #expect(configuration.apiHost == "www.tvseri.es")
        #expect(configuration.keychainGroup.hasSuffix(".es.tvseri.app"))
        #expect(AppServices.live(notifications: UserNotificationsClearing(), background: UIKitBackground()) != nil)
    }
}
