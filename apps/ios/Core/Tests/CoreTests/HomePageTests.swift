import Core
import Foundation
import Testing

/// Home's rows stand in the web's order (`HOME_SLOTS`), the member's own two
/// among the shared ones, whichever of them a day leaves out.
struct HomePageTests {
    /// The web's order, the Countdown in the stills' slot.
    private static let order = [
        "spotlight", "top-picks", "pick-one", "new-this-week", "because-you-watched",
        "binge-wall", "premieres", "stills", "countdown", "more-genre", "whats-on",
    ]

    /// The contract's member with both rows of their own (its answer has
    /// neither).
    private static func member() throws -> HomeMe {
        var me = try JSONDecoder().decode(HomeMe.self, from: Contract.data("app/home-me/member.json"))
        me.becauseYouWatched = HomeMe.placeholderFull.becauseYouWatched
        me.moreGenre = HomeMe.placeholderFull.moreGenre
        return me
    }

    @Test func aMembersPageIsInTheWebsOrder() throws {
        let me = try Self.member()
        let rows = HomePageRow.page(try #require(me.sections), me: me)

        #expect(rows.map(\.id) == Self.order.filter { $0 != "countdown" })
    }

    @Test func signedOutIsTheServersSectionsAlone() throws {
        let home = try JSONDecoder().decode(Home.self, from: Contract.data("app/home/countdown.json"))

        #expect(HomePageRow.page(home.sections, me: nil) == home.sections.map(HomePageRow.section))
    }

    @Test func whateverADayLeavesOutTheRestKeepTheirOrder() throws {
        let me = try Self.member()
        let sections = try #require(me.sections)
        for left in 0..<(1 << sections.count) {
            let drawn = sections.indices.filter { left & (1 << $0) != 0 }.map { sections[$0] }
            let ids = HomePageRow.page(drawn, me: me).map(\.id)

            #expect(ids == Self.order.filter(ids.contains), "\(ids)")
            #expect(ids.count == drawn.count + 2)
        }
    }
}
