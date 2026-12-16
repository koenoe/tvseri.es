import Core
import Foundation
import Testing

/// Every contract fixture decodes: today's answers (`app`) and a later
/// server's (`app-future`: unknown keys and enum values), which is what keeps
/// an old build working after additive changes.
struct ContractTests {
    @Test(arguments: ["app", "app-future"])
    func everyMeAnswerDecodes(_ generation: String) throws {
        let files = try Contract.files(generation, "me")
        #expect(!files.isEmpty)
        for file in files {
            #expect(throws: Never.self, "\(file.lastPathComponent)") {
                try JSONDecoder().decode(Me.self, from: Data(contentsOf: file))
            }
        }
    }

    @Test(arguments: ["app", "app-future"])
    func everyErrorAnswerDecodes(_ generation: String) throws {
        let files = try Contract.files(generation, "error")
        #expect(!files.isEmpty)
        for file in files {
            #expect(throws: Never.self, "\(file.lastPathComponent)") {
                try JSONDecoder().decode(AppErrorBody.self, from: Data(contentsOf: file))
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
