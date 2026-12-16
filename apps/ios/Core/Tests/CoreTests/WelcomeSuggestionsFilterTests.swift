import Core
import Testing

/// The watched step leaves out what the watching step put on Watching or
/// the Watchlist (`WelcomeSession.suggestions`). Guards commit 76ed7a685:
/// before it the watched grid offered those series again.
@MainActor
struct WelcomeSuggestionsFilterTests {
    @Test func theWatchedStepNeverOffersAWatchingPick() {
        var rng = SeededGenerator(seed: 76)
        for _ in 0..<2_000 {
            let tiles = (0..<Int.random(in: 0...30, using: &rng)).map { index in
                WelcomeTile(seriesId: Int.random(in: 1...40, using: &rng) * 100 + index, slug: "s\(index)", title: "Series \(index)")
            }
            let watching = Set(tiles.map(\.seriesId).filter { _ in Bool.random(using: &rng) })
            let part = rng.pick(SetupPart.allCases)

            let shown = WelcomeSession.suggestions(tiles, for: part) { watching.contains($0) }

            if part == .watched {
                #expect(shown.allSatisfy { !watching.contains($0.seriesId) })
                // Everything else stays, in the grid's order.
                #expect(shown == tiles.filter { !watching.contains($0.seriesId) })
            } else {
                #expect(shown == tiles)
            }
        }
    }
}
