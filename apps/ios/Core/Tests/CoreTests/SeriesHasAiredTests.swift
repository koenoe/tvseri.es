import Core
import Foundation
import Testing

/// Whether a series has aired, as its marking controls (the hero's eye, the
/// Remote's big key) read it: the best word known at that moment.
struct SeriesHasAiredTests {
    private func bear() throws -> Series {
        try JSONDecoder().decode(Series.self, from: Contract.data("app/series/the-bear.json"))
    }

    private func me(aired: Int) throws -> SeriesMe {
        var me = try JSONDecoder().decode(SeriesMe.self, from: Contract.data("app/series-me/partway.json"))
        me.airedCount = aired
        return me
    }

    @Test(arguments: [true, false])
    func whileThePageLoadsTheOpeningTilesWordStands(hint: Bool) {
        #expect(Series.hasAired(nil, me: nil, hint: hint) == hint)
    }

    @Test func theSeriesAnswerOverridesTheTile() throws {
        var unaired = try bear()
        unaired.prompt = nil
        #expect(Series.hasAired(try bear(), me: nil, hint: false))
        #expect(!Series.hasAired(unaired, me: nil, hint: true))
    }

    @Test func theMembersStateOverridesBoth() throws {
        #expect(Series.hasAired(nil, me: try me(aired: 3), hint: false))
        #expect(!Series.hasAired(try bear(), me: try me(aired: 0), hint: true))
    }
}
