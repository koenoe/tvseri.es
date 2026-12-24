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
        #expect(try Self.decoder.decode(ProfileRelationKind.self, from: Data(#""recommended""#.utf8)) == .unknown)
        #expect(try Self.decoder.decode(ProfileOverview.PickOne.Source.self, from: Data(#""friends""#.utf8)) == .unknown)
        #expect(try Self.decoder.decode(ProfileStats.ShowRow.Status.self, from: Data(#""hiatus""#.utf8)) == .unknown)
    }

    /// The chart never drew a season's gap as one: it waited for a kind of
    /// run the server doesn't send (24 Dec).
    @Test func aSeasonStandsOutWhileAnEpisodeOfItIsMissing() throws {
        let ledger = try Self.decoder.decode(ProfileLedger.self, from: Contract.data("app/profile-ledger/show.json"))
        let looks = { (isOpen: (ProfileLedger.Hole) -> Bool) -> [Int: ProfileLedger.SeasonLook] in
            Dictionary(uniqueKeysWithValues: ledger.seasons.map { ($0.season, ledger.look(of: $0, isOpen: isOpen)) })
        }
        let holed = Set(ledger.holes.map(\.season))
        #expect(!holed.isEmpty)

        let unanswered = looks { _ in true }
        #expect(Set(unanswered.filter { $0.value == .open }.keys) == holed)
        // One of them marked or skipped, on this page or another.
        let first = try #require(ledger.holes.first)
        #expect(looks { $0 != first }[first.season] == .settled)
        // Nothing watched and nothing missing: it hasn't aired.
        let unaired = ledger.seasons.filter { $0.runs.isEmpty && !holed.contains($0.season) }
        #expect(!unaired.isEmpty)
        #expect(unaired.allSatisfy { unanswered[$0.season] == .unaired })
    }
}
