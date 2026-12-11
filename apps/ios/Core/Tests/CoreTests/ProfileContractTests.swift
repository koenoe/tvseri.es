import Core
import Foundation
import Testing

/// Every Profile contract fixture decodes across both today's (`app`) and a
/// later server's (`app-future`) answers, keeping old app builds working
/// after additive schema changes.
struct ProfileContractTests {
    private static let decoder = JSONDecoder()

    @Test(arguments: ["app", "app-future"])
    func everyOverviewDecodes(_ generation: String) throws {
        try decodeAll(ProfileOverview.self, generation: generation, endpoint: "profile-overview")
    }

    @Test(arguments: ["app", "app-future"])
    func everyLibraryDecodes(_ generation: String) throws {
        try decodeAll(ProfileLibrary.self, generation: generation, endpoint: "profile-library")
    }

    @Test(arguments: ["app", "app-future"])
    func everyCalendarDecodes(_ generation: String) throws {
        try decodeAll(ProfileCalendar.self, generation: generation, endpoint: "profile-calendar")
    }

    @Test(arguments: ["app", "app-future"])
    func everyHistoryDecodes(_ generation: String) throws {
        try decodeAll(ProfileHistory.self, generation: generation, endpoint: "profile-history")
    }

    @Test(arguments: ["app", "app-future"])
    func everyCircleDecodes(_ generation: String) throws {
        try decodeAll(ProfileCircle.self, generation: generation, endpoint: "profile-circle")
    }

    @Test(arguments: ["app", "app-future"])
    func everySocialPageDecodes(_ generation: String) throws {
        try decodeAll(ProfileSocialPage.self, generation: generation, endpoint: "profile-social")
    }

    @Test(arguments: ["app", "app-future"])
    func everyFollowResultDecodes(_ generation: String) throws {
        try decodeAll(ProfileFollowResult.self, generation: generation, endpoint: "profile-follow")
    }

    @Test(arguments: ["app", "app-future"])
    func everyLedgerDecodes(_ generation: String) throws {
        try decodeAll(ProfileLedger.self, generation: generation, endpoint: "profile-ledger")
    }

    @Test(arguments: ["app", "app-future"])
    func everyBulkResultDecodes(_ generation: String) throws {
        try decodeAll(ProfileBulkResult.self, generation: generation, endpoint: "profile-bulk")
    }

    @Test(arguments: ["app", "app-future"])
    func everyWatchProvidersResultDecodes(_ generation: String) throws {
        try decodeAll(ProfileWatchProvidersResult.self, generation: generation, endpoint: "profile-watch-providers")
    }

    @Test(arguments: ["app", "app-future"])
    func everyStatsDecodes(_ generation: String) throws {
        try decodeAll(ProfileStats.self, generation: generation, endpoint: "profile-stats")
    }

    @Test func unknownPicklistsDecodeSafelyToUnknownCase() throws {
        #expect(try Self.decoder.decode(ProfileLibrary.Shelf.self, from: Data(#""future-shelf""#.utf8)) == .unknown)
        #expect(try Self.decoder.decode(ProfileWatchSource.self, from: Data(#""future-service-sync""#.utf8)) == .unknown)
        #expect(try Self.decoder.decode(ProfileLedger.RunKind.self, from: Data(#""rewatch""#.utf8)) == .unknown)
        #expect(try Self.decoder.decode(ProfileRelationKind.self, from: Data(#""recommended""#.utf8)) == .unknown)
        #expect(try Self.decoder.decode(ProfileOverview.PickOne.Source.self, from: Data(#""friends""#.utf8)) == .unknown)
        #expect(try Self.decoder.decode(ProfileStats.ShowRow.Status.self, from: Data(#""hiatus""#.utf8)) == .unknown)
    }

    private func decodeAll<T: Decodable>(_ type: T.Type, generation: String, endpoint: String) throws {
        let files = try Contract.files(generation, endpoint)
        #expect(!files.isEmpty, "Missing fixtures for \(generation)/\(endpoint)")
        for file in files {
            #expect(throws: Never.self, "\(generation)/\(endpoint)/\(file.lastPathComponent)") {
                try Self.decoder.decode(type, from: Data(contentsOf: file))
            }
        }
    }
}
