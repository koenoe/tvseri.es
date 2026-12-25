@testable import Core
import Foundation
import Testing

/// Every contract fixture decodes: today's answers (`app`) and a later
/// server's (`app-future`: unknown keys and enum values), which is what keeps
/// an old build working after additive changes.
struct ContractTests {
    /// What the app reads each endpoint's answer as; nil for one no row names.
    private static func type(of endpoint: String) -> (any Decodable.Type)? {
        switch endpoint {
        case "config": AppConfig.self
        case "connection-detail": ConnectionDetail.self
        case "connection-review": ConnectionReview.Page.self
        case "connection-review-dismiss": ReviewDismissed.self
        case "connection-review-dismiss-all": ReviewDismissedAll.self
        case "connection-review-resolve": ReviewResolved.self
        case "connections": ConnectedApps.self
        case "connections-disconnect": ConnectionDisconnected.self
        case "connections-link": ConnectionLinkReply.self
        case "credits": Credits.self
        case "discover": Discover.self
        case "discover-index": LandingIndex.self
        case "discover-landing": Landing.self
        case "discover-landing-more": LandingMore.self
        case "episode": Episode.self
        case "error": AppErrorBody.self
        case "home": Home.self
        case "home-me": HomeMe.self
        case "me": Me.self
        case "notifications": NotificationsPage.self
        case "passkey-creation": PasskeyCreation.self
        case "passkeys": Passkeys.self
        case "person": PersonPage.self
        case "person-awards": PersonAwards.self
        case "person-me": PersonMe.self
        case "person-self-credits": PersonSelfCredits.self
        case "plex": PlexDetail.self
        case "plex-write": PlexReply.self
        case "profile-bulk": ProfileBulkResult.self
        case "profile-calendar": ProfileCalendar.self
        case "profile-circle": ProfileCircle.self
        case "profile-follow": ProfileFollowResult.self
        case "profile-history": ProfileHistory.self
        case "profile-ledger": ProfileLedger.self
        case "profile-library": ProfileLibrary.self
        case "profile-overview": ProfileOverview.self
        case "profile-social": ProfileSocialPage.self
        case "profile-stats": ProfileStats.self
        case "profile-watch-providers": ProfileWatchProvidersResult.self
        case "scenes": AppScenes.self
        case "search": SearchResults.self
        case "search-me": SearchMe.self
        case "season": Season.self
        case "series": Series.self
        case "series-history": SeriesHistory.self
        case "series-marks": SeriesMarkResult.self
        case "series-me": SeriesMe.self
        case "series-states": SeriesStates.self
        case "settings-counts": SettingsCounts.self
        case "settings-services": SettingsServices.self
        case "settings-services-sync": ServicesSync.self
        case "username-check": UsernameCheck.self
        case "welcome": Welcome.self
        case "welcome-history": WelcomeHistory.self
        case "welcome-states": WelcomeStates.self
        case "welcome-suggestions": WelcomeSuggestions.self
        default: nil
        }
    }

    /// Answers the app never reads, and those only their own suites can:
    /// the attest routes (`IntegrityServerTests`) and Plex's URL (`PlexCardTests`).
    private static let elsewhere: Set = [
        "attest-challenge", "attest-token", "brought-in", "connections-sync", "me-delete", "notifications-saved", "plex-url", "welcome-stamped",
    ]

    /// A folder with no row here fails: a new endpoint gets its type.
    @Test(arguments: ["app", "app-future"])
    func everyAnswerDecodes(_ generation: String) throws {
        let folders = try FileManager.default.contentsOfDirectory(atPath: Contract.file(generation).path())
            .filter { !$0.hasPrefix(".") && !Self.elsewhere.contains($0) }
        #expect(folders.count > 40)
        for endpoint in folders {
            guard let type = Self.type(of: endpoint) else {
                Issue.record("\(generation)/\(endpoint) has no type")
                continue
            }
            let files = try Contract.files(generation, endpoint)
            #expect(!files.isEmpty, "\(generation)/\(endpoint)")
            for file in files {
                #expect(throws: Never.self, "\(generation)/\(endpoint)/\(file.lastPathComponent)") {
                    try JSONDecoder().decode(type, from: Data(contentsOf: file))
                }
            }
        }
    }

    @Test func theMemberFixtureReadsAsItsKnownValues() throws {
        let file = Contract.root.appending(path: "app/me/member.json")
        let me = try JSONDecoder().decode(Me.self, from: Data(contentsOf: file))

        #expect(me == Me(id: "01STUBALEX0000000000000000", username: "alex", name: "Alex Example", email: "alex@example.com", region: "GB", createdAt: "2024-11-03T10:00:00.000Z", welcomeSeen: false))
    }

    @Test func aMemberWithoutANameOrEmailDecodes() throws {
        let json = #"{"createdAt":"2024-11-03T10:00:00.000Z","email":null,"id":"1","name":null,"region":"US","username":"sam","welcomeSeen":true}"#
        let me = try JSONDecoder().decode(Me.self, from: Data(json.utf8))

        #expect(me == Me(id: "1", username: "sam", name: nil, email: nil, region: "US", createdAt: "2024-11-03T10:00:00.000Z", welcomeSeen: true))
    }

    @Test(arguments: [
        ("AccountGone", AppErrorCode.accountGone),
        ("Unauthorized", .unauthorized),
        ("UpgradeRequired", .upgradeRequired),
        ("Unavailable", .unavailable),
        ("Failed", .failed),
        ("PasskeyNotVerified", .passkeyNotVerified),
        ("PasskeyAlreadyAdded", .passkeyAlreadyAdded),
        ("PasskeyLimit", .passkeyLimit),
        ("ReauthRequired", .reauthRequired),
        ("RateLimited", .unknown),
    ])
    func errorCodesDecodeAndAnUnknownOneIsUnknown(_ raw: String, _ code: AppErrorCode) throws {
        let body = try JSONDecoder().decode(AppErrorBody.self, from: Data(#"{"error":"\#(raw)"}"#.utf8))

        #expect(body.error == code)
    }
}
