import Core
import Foundation
import Testing

/// The season menu's rows say how many episodes each season has (owner, 6
/// Dec: "do they even reflect the number of episodes?"). The count a row
/// shows must be the number of episodes the season's own answer lists.
struct SeasonMenuCountTests {
    @Test(arguments: ["airing.json", "next-up.json", "signed-out.json", "watched.json"])
    func aMenuRowsCountIsTheSeasonsEpisodeList(_ fixture: String) throws {
        let series = try JSONDecoder().decode(Series.self, from: Contract.data("app/series/the-bear.json"))
        let season = try JSONDecoder().decode(Season.self, from: Contract.data("app/season/\(fixture)"))
        let row = try #require(series.seasons.first { $0.number == season.number })

        #expect(row.menuSubtitle == Self.episodes(season.line.count))
    }

    @Test func theSubtitleDropsTheYearAndKeepsTheOtherWords() {
        #expect(Series.SeasonOption(name: "Season 1", number: 1, sub: "2022 · 8 episodes").menuSubtitle == "8 episodes")
        #expect(Series.SeasonOption(name: "Specials", number: 0, sub: "1 episode").menuSubtitle == "1 episode")
        #expect(Series.SeasonOption(name: "Season 5", number: 5, sub: "Announced").menuSubtitle == "Announced")
        #expect(Series.SeasonOption(name: "Season 6", number: 6, sub: "No date yet").menuSubtitle == "No date yet")
    }

    @Test(arguments: ["airing.json", "next-up.json", "signed-out.json", "watched.json"])
    func aLoadingGridHasTheSeasonsEpisodeCount(_ fixture: String) throws {
        let series = try JSONDecoder().decode(Series.self, from: Contract.data("app/series/the-bear.json"))
        let season = try JSONDecoder().decode(Season.self, from: Contract.data("app/season/\(fixture)"))
        let row = try #require(series.seasons.first { $0.number == season.number })

        #expect(row.episodeCount == season.line.count)
    }

    @Test func theCountIsReadFromTheSubtitleOrIsNil() {
        #expect(Series.SeasonOption(name: "Season 1", number: 1, sub: "2022 · 8 episodes").episodeCount == 8)
        #expect(Series.SeasonOption(name: "Specials", number: 0, sub: "1 episode").episodeCount == 1)
        #expect(Series.SeasonOption(name: "Season 5", number: 5, sub: "Announced").episodeCount == nil)
        #expect(Series.SeasonOption(name: "Season 6", number: 6, sub: "No date yet").episodeCount == nil)
    }

    private static func episodes(_ count: Int) -> String {
        count == 1 ? "1 episode" : "\(count) episodes"
    }
}
