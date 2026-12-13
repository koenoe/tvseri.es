import Core
import Testing
@testable import tvseries

/// The menu's rows speak only from answers the app holds.
@MainActor
struct LibraryMenuFactsTests {
    @Test func nothingLoadedSaysNothing() {
        #expect(LibraryMenuFacts(counts: nil).counts.isEmpty)
    }

    @Test func everyShelfRowTakesItsCount() throws {
        let counts = try #require(ProfileLibrary.placeholder(owner: true).counts)
        let facts = LibraryMenuFacts(counts: counts)
        #expect(facts.counts[.watching] == counts.watching)
        #expect(facts.counts[.upToDate] == counts.upToDate)
        #expect(facts.counts[.watchlist] == counts.watchlist)
        #expect(facts.counts[.finished] == counts.finished)
        #expect(facts.counts[.favourites] == counts.favourites)
        #expect(facts.counts[.stopped] == counts.stopped)
        #expect(facts.counts[.calendar] == nil)
    }

    /// Stopped is left out at 0 (the web's `shelvesFor`), unless it's the
    /// page shown; before any shelf answer counts it, it stays within reach.
    @Test func stoppedIsLeftOutAtZeroUnlessShown() throws {
        var counts = try #require(ProfileLibrary.placeholder(owner: true).counts)
        let unknown = LibraryMenuFacts(counts: nil)
        #expect(LibraryDestination.menu(signedIn: true, counts: unknown.counts).contains(.stopped))

        counts.stopped = 0
        let none = LibraryMenuFacts(counts: counts)
        #expect(!LibraryDestination.menu(signedIn: true, counts: none.counts, shown: .watching).contains(.stopped))
        #expect(LibraryDestination.menu(signedIn: true, counts: none.counts, shown: .stopped).contains(.stopped))
        #expect(LibraryDestination.menu(signedIn: true, counts: none.counts).count == LibraryDestination.menu.count - 1)

        counts.stopped = 2
        let some = LibraryMenuFacts(counts: counts)
        #expect(LibraryDestination.menu(signedIn: true, counts: some.counts) == LibraryDestination.menu)

        #expect(LibraryDestination.menu(signedIn: false, counts: some.counts) == [.year])
    }

    /// Up to date shows at 0 too, and before any answer counts it, so the
    /// answer adds no row (a member's landing jumped, 12 Dec); the page
    /// shown keeps its row.
    @Test func upToDateShowsBeforeAndOnceCounted() throws {
        var counts = try #require(ProfileLibrary.placeholder(owner: true).counts)
        let unknown = LibraryMenuFacts(counts: nil)
        #expect(LibraryDestination.menu(signedIn: true, counts: unknown.counts).contains(.upToDate))
        counts.stopped = 2
        #expect(LibraryDestination.menu(signedIn: true, counts: unknown.counts) == LibraryDestination.menu(signedIn: true, counts: LibraryMenuFacts(counts: counts).counts))
        #expect(LibraryDestination.menu(signedIn: true, counts: unknown.counts, shown: .upToDate).contains(.upToDate))

        counts.upToDate = 0
        #expect(LibraryDestination.menu(signedIn: true, counts: LibraryMenuFacts(counts: counts).counts).contains(.upToDate))
        counts.upToDate = 3
        let some = LibraryMenuFacts(counts: counts).counts
        #expect(some[.upToDate] == 3)
        #expect(LibraryDestination.menu(signedIn: true, counts: some).contains(.upToDate))
        #expect(!LibraryDestination.menu(signedIn: false, counts: some).contains(.upToDate))
    }
}
