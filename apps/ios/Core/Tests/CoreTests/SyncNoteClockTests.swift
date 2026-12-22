import Core
import Foundation
import Testing

/// A sync note's clock part: the web's `formatClock`, 24-hour with two
/// digits each side, on the device's own zone.
struct SyncNoteClockTests {
    private static let utc = TimeZone.gmt

    private static func clock(at seconds: Double, in zone: TimeZone = utc) -> String {
        HomeMe.SyncNote.Part(kind: .clock, text: "", at: seconds * 1000).words(in: zone, now: .now)
    }

    @Test(arguments: [
        (0, "00:00"),
        (5 * 3600 + 12 * 60, "05:12"),
        (12 * 3600 + 7 * 60, "12:07"),
        (23 * 3600 + 59 * 60 + 59, "23:59"),
    ] as [(Double, String)])
    func aClockIsTwentyFourHourWithTwoDigits(seconds: Double, words: String) {
        #expect(Self.clock(at: seconds) == words)
    }

    @Test func aClockReadsTheZoneItIsGiven() throws {
        let kolkata = try #require(TimeZone(identifier: "Asia/Kolkata"))
        #expect(Self.clock(at: 0, in: kolkata) == "05:30")
        let honolulu = try #require(TimeZone(identifier: "Pacific/Honolulu"))
        #expect(Self.clock(at: 0, in: honolulu) == "14:00")
    }

    @Test func otherPartsKeepTheirWordsAndAClockWithoutATimeHasNone() {
        #expect(HomeMe.SyncNote.Part(kind: .text, text: "nothing new").words(in: Self.utc, now: .now) == "nothing new")
        #expect(HomeMe.SyncNote.Part(kind: .clock, text: "").words(in: Self.utc, now: .now) == "")
    }
}
