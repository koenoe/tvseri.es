import Core
import Testing
@testable import tvseries

/// A Library list screen's first frame: its own shelf's ghost grid, as
/// many tiles as the shelf last held, never another shelf's tiles.
@MainActor
struct LibraryPlaceholderTests {
    @Test func theGhostGridTakesTheShelfsLastKnownSize() {
        let page = ProfileLibrary.placeholder(owner: true).items.count
        #expect(page > 2)
        let finished = ProfileLibrary.placeholder(owner: true, shelf: .finished, lastKnownCount: 2)
        #expect(finished.shelf == .finished)
        #expect(finished.items.count == 2)
        #expect(finished.total == 2)
        // An empty shelf still draws one tile: the empty state waits for the answer.
        #expect(ProfileLibrary.placeholder(owner: true, shelf: .stopped, lastKnownCount: 0).items.count == 1)
        // A big shelf draws one page; no count draws the placeholder's page.
        #expect(ProfileLibrary.placeholder(owner: true, shelf: .watchlist, lastKnownCount: 500).items.count == page)
        #expect(ProfileLibrary.placeholder(owner: true, shelf: .watchlist, lastKnownCount: nil).items.count == page)
    }
}
