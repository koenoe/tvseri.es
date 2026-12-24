import Core
import Foundation
import Testing
@testable import tvseries

@MainActor
struct SeasonLineTests {
    /// The episodes come from the server, which has never been seen to
    /// repeat a number: if it does, the line draws the first, it doesn't crash.
    @Test func anEpisodeNumberTwiceKeepsTheFirst() throws {
        let season = try JSONDecoder().decode(Season.self, from: Data(DemoContract.answer("season/watched").utf8))
        let episodes = season.allEpisodes
        var again = try #require(episodes.first)
        again.title = "Again"
        let line = SeasonLine(line: season.line, episodes: episodes + [again], onToggle: { _, _ in }, onPaintRun: { _, _ in })
        #expect(line.episodeByNumber.count == episodes.count)
        #expect(line.episodeByNumber[again.episodeNumber] == episodes.first)
    }
}
