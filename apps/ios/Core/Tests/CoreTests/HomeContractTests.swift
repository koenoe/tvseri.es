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

        #expect(home.day == "2026-11-12")
        #expect(home.sections.map(\.kind) == [.spotlight, .topPicks, .pickOne, .hiddenGems, .newThisWeek, .premieres])
        let spotlight = try #require(home.sections.first)
        #expect(spotlight.items.count == 10)
        #expect(spotlight.items.first?.label == "#1 trending this week")
        #expect(spotlight.items.first?.color == "#212628")
        #expect(home.sections[3].subtitle == "Loved by the few who found them")
    }

    @Test func aSectionOfANewKindIsSkipped() throws {
        let home = try JSONDecoder().decode(Home.self, from: Contract.data("app-future/home/new-kinds.json"))

        #expect(home.sections.map(\.kind) == [.topPicks])
    }

    @Test func aPremieresCountdownIsWordedFromItsDay() throws {
        let home = try JSONDecoder().decode(Home.self, from: Contract.data("app/home/signed-out.json"))
        let premiere = try #require(home.sections.last?.items.first)
        let now = Date(timeIntervalSince1970: 1_794_484_800) // Nov 12, 2026, noon UTC

        #expect(premiere.countdown(now: now) == RelativeDate.Countdown(count: 0, unit: .today))
    }
}
