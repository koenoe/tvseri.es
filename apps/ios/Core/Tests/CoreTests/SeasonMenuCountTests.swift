@testable import Core
import Foundation
import Testing

/// A loading season's grid has as many places as its row names episodes:
/// the number the season's own answer lists.
struct SeasonMenuCountTests {
    @Test(arguments: ["airing.json", "next-up.json", "signed-out.json", "watched.json"])
    func aLoadingGridHasTheSeasonsEpisodeCount(_ fixture: String) throws {
        let series = try JSONDecoder().decode(Series.self, from: Contract.data("app/series/the-bear.json"))
        let season = try JSONDecoder().decode(Season.self, from: Contract.data("app/season/\(fixture)"))
        let row = try #require(series.seasons.first { $0.number == season.number })

        #expect(row.episodeCount == season.line.count)
    }

    @Test func theCountIsReadFromTheSubtitleOrIsNil() {
        #expect(option("Season 1", 1, "2022 · 8 episodes").episodeCount == 8)
        #expect(option("Specials", 0, "1 episode").episodeCount == 1)
        #expect(option("Season 5", 5, "Announced").episodeCount == nil)
        #expect(option("Season 6", 6, "No date yet").episodeCount == nil)
    }
}

/// A season row with only the words these tests read.
private func option(_ name: String, _ number: Int, _ sub: String) -> Series.SeasonOption {
    Series.SeasonOption(name: name, number: number, sub: sub, state: "", tone: .default, label: name)
}
