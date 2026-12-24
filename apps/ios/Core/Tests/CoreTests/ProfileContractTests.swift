import Core
import Foundation
import Testing

/// Every Profile contract fixture decodes across both today's (`app`) and a
/// later server's (`app-future`) answers, keeping old app builds working
/// after additive schema changes.
struct ProfileContractTests {
    private static let decoder = JSONDecoder()

    @Test func unknownPicklistsDecodeSafelyToUnknownCase() throws {
        #expect(try Self.decoder.decode(ProfileLibrary.Shelf.self, from: Data(#""future-shelf""#.utf8)) == .unknown)
        #expect(try Self.decoder.decode(ProfileWatchSource.self, from: Data(#""future-service-sync""#.utf8)) == .unknown)
        #expect(try Self.decoder.decode(ProfileLedger.RunKind.self, from: Data(#""rewatch""#.utf8)) == .unknown)
        #expect(try Self.decoder.decode(ProfileRelationKind.self, from: Data(#""recommended""#.utf8)) == .unknown)
        #expect(try Self.decoder.decode(ProfileOverview.PickOne.Source.self, from: Data(#""friends""#.utf8)) == .unknown)
        #expect(try Self.decoder.decode(ProfileStats.ShowRow.Status.self, from: Data(#""hiatus""#.utf8)) == .unknown)
    }
}
