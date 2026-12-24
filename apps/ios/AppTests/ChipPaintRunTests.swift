import Core
import Foundation
import Testing
@testable import tvseries

/// Watch history's painted run: a press-and-hold and a sideways drag can
/// recognise together, so one touch may start the run twice.
@MainActor
struct ChipPaintRunTests {
    /// However often it's started, a run keeps the chip and the way the
    /// first start gave it, and ends on the last aired chip it crossed.
    @Test func aRunStartedAgainKeepsItsFirstChip() throws {
        let history = try JSONDecoder().decode(SeriesHistory.self, from: Data(DemoContract.answer("series-history/partway").utf8))
        var random = SeededGenerator(seed: 24)
        for _ in 0..<400 {
            let season = random.pick(history.seasons)
            let mode = random.pick(HistoryEditMode.allCases)
            var run: ChipPaintRun?
            var first: Int?
            var last: Int?
            for _ in 0..<Int.random(in: 2...8, using: &random) {
                let index = Int.random(in: 0..<season.episodes.count, using: &random)
                if run == nil || Bool.random(using: &random) {
                    run = ChipPaintRun.started(run, at: index, in: season, mode: mode)
                    if first == nil, run != nil { (first, last) = (index, index) }
                } else {
                    run = run?.moved(to: index, in: season)
                    if season.episodes[index].isAired { last = index }
                }
            }
            let painted = try #require(first)
            let unmarks = mode != .upTo && season.episodes[painted].isWatched
            #expect(run == ChipPaintRun(from: painted, to: last ?? painted, direction: unmarks ? .unmark : .mark), "\(season.name), \(mode)")
        }
    }
}
