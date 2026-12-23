import Core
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

        #expect(home.sections.map(\.kind) == [.spotlight, .topPicks, .pickOne, .newThisWeek, .bingeWall, .premieres, .stills, .whatsOn])
        let spotlight = try #require(home.sections.first)
        #expect(spotlight.items.count == 10)
        #expect(spotlight.items.first?.label == "#1 trending this week")
        #expect(spotlight.items.first?.color == "#212628")
        #expect(home.sections.first { $0.kind == .premieres }?.subtitle == "New series and new seasons, next 60 days")
    }

    @Test func aSectionOfANewKindIsSkipped() throws {
        let home = try JSONDecoder().decode(Home.self, from: Contract.data("app-future/home/new-kinds.json"))

        #expect(home.sections.map(\.kind) == [.topPicks])
    }

    @Test func aPremieresCountdownIsWordedFromItsDay() throws {
        let home = try JSONDecoder().decode(Home.self, from: Contract.data("app/home/signed-out.json"))
        let premiere = try #require(home.sections.first { $0.kind == .premieres }?.items.first)
        let now = Date(timeIntervalSince1970: 1_794_398_400) // Nov 11, 2026, noon UTC

        #expect(premiere.countdown(now: now) == RelativeDate.Countdown(count: 0, unit: .today))
    }

    @Test func theCardsOfTheirOwnReadTheirParts() throws {
        let home = try JSONDecoder().decode(Home.self, from: Contract.data("app/home/signed-out.json"))
        let stills = try #require(home.sections.first { $0.kind == .stills }?.stills)
        let whatsOn = try #require(home.sections.first { $0.kind == .whatsOn }?.whatsOn)

        #expect((1...12).contains(stills.stills.count))
        #expect(!whatsOn.channels.isEmpty)
    }

    /// The Countdown stands in the stills' place when a premiere is near.
    @Test func theCountdownTakesTheStillsPlace() throws {
        let home = try JSONDecoder().decode(Home.self, from: Contract.data("app/home/countdown.json"))
        let countdown = try #require(home.sections.first { $0.kind == .countdown }?.countdown)

        #expect(home.sections.map(\.kind) == [.spotlight, .topPicks, .pickOne, .newThisWeek, .bingeWall, .premieres, .countdown, .whatsOn])
        #expect(countdown.items.count == countdown.links.count)
        #expect(countdown.items.first?.airDate.isEmpty == false)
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
        {"failed":true,"items":[],"kind":"stills","stills":null,"subtitle":"","title":"One season in stills"},
        {"failed":true,"items":[],"kind":"whats-on","subtitle":"","title":"What’s on","whatsOn":null}
        ]}
        """#
        let home = try JSONDecoder().decode(Home.self, from: Data(json.utf8))

        #expect(home.sections.map(\.kind) == [.stills, .whatsOn])
        #expect(home.sections.map(\.failed) == [true, true])
    }
}
