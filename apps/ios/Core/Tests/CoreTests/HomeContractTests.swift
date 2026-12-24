@testable import Core
import Foundation
import Testing

/// Home's answer decodes, and a section kind a later server adds is skipped
/// rather than failing Home.
struct HomeContractTests {
    @Test(arguments: ["app", "app-future"])
    func everyHomeAnswerDecodes(_ generation: String) throws {
        let files = try Contract.files(generation, "home")
        #expect(!files.isEmpty)
        for file in files {
            #expect(throws: Never.self, "\(generation)/home/\(file.lastPathComponent)") {
                try JSONDecoder().decode(Home.self, from: Data(contentsOf: file))
            }
        }
    }

    @Test func signedOutHomeReadsItsSectionsInTheWebsOrder() throws {
        let home = try JSONDecoder().decode(Home.self, from: Contract.data("app/home/signed-out.json"))

        #expect(home.sections.map(\.kind) == [.spotlight, .topPicks, .pickOne, .newThisWeek, .bingeWall, .premieres])
        let spotlight = try #require(home.sections.first)
        #expect(spotlight.items.count == 10)
        #expect(spotlight.items.first?.label == "#1 trending this week")
        #expect(spotlight.items.first?.color == "#212628")
        #expect(home.sections.first { $0.kind == .premieres }?.subtitle == "New series and new seasons, next 60 days")
    }

    /// 5e71f58cb: one new kind failed the whole of Home.
    @Test func aSectionOfANewKindIsSkipped() throws {
        let home = try JSONDecoder().decode(Home.self, from: Contract.data("app-future/home/new-kinds.json"))

        #expect(home.sections.map(\.kind) == [.topPicks])
    }

    @Test func aPremieresCountdownIsWordedFromItsDay() throws {
        let home = try JSONDecoder().decode(Home.self, from: Contract.data("app/home/signed-out.json"))
        let premieres = try #require(home.sections.first { $0.kind == .premieres }?.items)
        let now = Date(timeIntervalSince1970: 1_794_398_400) // Nov 11, 2026, noon UTC

        #expect(premieres[0].countdown(now: now) == RelativeDate.Countdown(count: 6, unit: .day))
        #expect(premieres[1].countdown(now: now) == RelativeDate.Countdown(count: 0, unit: .today))
        // The website's names (`ticketLabel`); the day itself is spoken.
        #expect(premieres[0].spokenPremiere(now: now) == "The White Lotus, Season 4 premiere, Tue Nov 17, on HBO")
        #expect(premieres[1].spokenPremiere(now: now) == "Mocro Maffia, Season 7, Today, Wed Nov 11")
        #expect(premieres[2].spokenPremiere(now: now) == "Dept. Q, Season 2, Thu Nov 12, on Netflix")
    }

    /// The lead is first in its row or there is none, and it alone has a
    /// genre and a wordmark to draw.
    @Test func premieresLeadIsFirstOrNone() throws {
        for (file, leads) in [("signed-out", true), ("no-lead", false)] {
            let home = try JSONDecoder().decode(Home.self, from: Contract.data("app/home/\(file).json"))
            let items = try #require(home.sections.first { $0.kind == .premieres }?.items)

            #expect(items.map(\.lead) == items.indices.map { leads && $0 == 0 }, "\(file)")
            for item in items {
                #expect(!item.poster.isEmpty, "\(file): \(item.title)")
                #expect(item.meta.map(\.kind) == (item.lead ? [.date, .genres] : [.date]), "\(file): \(item.title)")
                #expect(item.lead || item.network?.wordmark == nil, "\(file): \(item.title)")
            }
            #expect((items[0].network?.wordmark != nil) == leads, "\(file)")
        }
    }

    /// New this week draws the poster, the facts and the shade on the
    /// backdrop, in the server's words; a fact it doesn't know isn't sent.
    @Test func newThisWeekReadsItsPictures() throws {
        let home = try JSONDecoder().decode(Home.self, from: Contract.data("app/home/signed-out.json"))
        let items = try #require(home.sections.first { $0.kind == .newThisWeek }).items

        #expect(items.first?.facts == ["Comedy", "Disney+", "All 4 out"])
        #expect(items.first?.meta.map(\.kind) == [.genres, .network, .seasons])
        #expect(items.first?.meta.map(\.icon) == [.tag, .network, .season])
        #expect(items.last?.meta.map(\.kind) == [.genres])
        for item in items {
            #expect(!item.backdrop.isEmpty && !item.poster.isEmpty && !item.color.isEmpty && item.label.isEmpty)
        }
    }

    /// What to binge: the walls in their order, each with pictures that have
    /// a time and a place to open.
    @Test func whatToBingeReadsItsWalls() throws {
        let home = try JSONDecoder().decode(Home.self, from: Contract.data("app/home/signed-out.json"))
        let walls = try #require(home.sections.first { $0.kind == .bingeWall }).walls

        #expect(walls.map(\.key) == [.tonight, .weekend, .month, .season])
        for pick in walls.flatMap(\.picks) {
            #expect(pick.minutes > 0 && pick.episodes > 0 && pick.own == nil)
            #expect(!pick.label.isEmpty && !pick.open.isEmpty)
            #expect(pick.show.meta.map(\.kind) == [.length, .seasons, .genres])
        }
    }

    @Test func aMembersOwnPicksSayWhyTheyreTheirs() throws {
        let me = try JSONDecoder().decode(HomeMe.self, from: Contract.data("app/home-me/member.json"))
        let walls = try #require(me.sections?.first { $0.kind == .bingeWall }).walls

        #expect(Set(walls.flatMap(\.picks).compactMap(\.own)) == [.watching, .watchlist])
    }

    /// A later server's wall this build can't name is left out, and a
    /// section with no other is skipped.
    @Test func aWallOfALaterLengthIsLeftOut() throws {
        let home = try #require(String(data: Contract.data("app/home/signed-out.json"), encoding: .utf8))
        let one = try JSONDecoder().decode(Home.self, from: Data(home.replacing(#""key": "month""#, with: #""key": "decade""#).utf8))
        #expect(one.sections.first { $0.kind == .bingeWall }?.walls.map(\.key) == [.tonight, .weekend, .season])

        var none = home
        for key in ["tonight", "weekend", "month", "season"] { none = none.replacing("\"key\": \"\(key)\"", with: #""key": "decade""#) }
        #expect(try JSONDecoder().decode(Home.self, from: Data(none.utf8)).sections.contains { $0.kind == .bingeWall } == false)
    }

    /// Production sent a Binge runtime of 66.2 minutes on 7 Dec, and an Int
    /// field took all of Home down: a section the build can't read is now
    /// skipped, and the runtime reads as a Double.
    @Test func aSectionItCantReadIsSkippedNotFatal() throws {
        let tile = #"{"airDate":"","backdrop":"","color":"","facts":[],"id":1,"label":"","line":"","logo":"","meta":[],"poster":"","title":"A"}"#
        let json = #"""
        {"day":"2026-12-07","sections":[
        {"failed":false,"items":[\#(tile)],"kind":"top-picks","subtitle":"","title":"Top Picks"},
        {"failed":false,"items":[{"id":"not a number"}],"kind":"new-this-week","subtitle":"","title":"New this week"}
        ]}
        """#
        let home = try JSONDecoder().decode(Home.self, from: Data(json.utf8))

        #expect(home.sections.map(\.kind) == [.topPicks])
    }

    /// A card whose read failed comes as its failed state with nothing in it
    /// (the web's `homeSections`): Home keeps its place and its Try again, as
    /// it does for a row, rather than leaving it out until the next read
    /// brings the whole card in.
    @Test func aFailedCardKeepsItsPlace() throws {
        let json = #"""
        {"day":"2026-12-07","sections":[
        {"bingeWalls":null,"failed":true,"items":[],"kind":"pick-one","subtitle":"","title":"Can’t decide? Let us pick"},
        {"bingeWalls":null,"failed":true,"items":[],"kind":"binge-wall","subtitle":"","title":"What to binge"}
        ]}
        """#
        let home = try JSONDecoder().decode(Home.self, from: Data(json.utf8))

        #expect(home.sections.map(\.kind) == [.pickOne, .bingeWall])
        #expect(home.sections.map(\.failed) == [true, true])
    }
}
