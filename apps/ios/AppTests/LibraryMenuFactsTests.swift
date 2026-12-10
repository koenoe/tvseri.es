import Core
import Testing
@testable import tvseries

/// The menu's rows speak only from answers the app holds.
@MainActor
struct LibraryMenuFactsTests {
    @Test func nothingLoadedSaysNothing() {
        let facts = LibraryMenuFacts(upNext: nil, counts: nil)
        #expect(facts.subtitles.isEmpty)
        #expect(facts.counts.isEmpty)
    }

    @Test func upNextNamesItsSeriesAndWatchingTheFirstThree() throws {
        let items = try #require(ProfileOverview.placeholder(owner: true).owner?.upNext?.items)
        try #require(!items.isEmpty)
        let facts = LibraryMenuFacts(upNext: items, counts: nil)
        #expect(facts.subtitles[.overview] == "\(items[0].title) \(items[0].code)")
        #expect(facts.subtitles[.watching] == items.prefix(3).map(\.title).joined(separator: ", "))
    }

    @Test func anEmptyUpNextSaysSo() {
        let facts = LibraryMenuFacts(upNext: [], counts: nil)
        #expect(facts.subtitles[.overview] == "Nothing in progress")
        #expect(facts.subtitles[.watching] == nil)
    }

    @Test func everyShelfRowTakesItsCount() throws {
        let counts = try #require(ProfileLibrary.placeholder(owner: true).counts)
        let facts = LibraryMenuFacts(upNext: nil, counts: counts)
        #expect(facts.counts[.watching] == counts.watching)
        #expect(facts.counts[.watchlist] == counts.watchlist)
        #expect(facts.counts[.finished] == counts.finished)
        #expect(facts.counts[.favourites] == counts.favourites)
        #expect(facts.counts[.stopped] == counts.stopped)
        #expect(facts.counts[.calendar] == nil)
        #expect(facts.counts[.overview] == nil)
    }

    /// Stopped is left out at 0 (the web's `shelvesFor`), unless it's the
    /// page shown; before any shelf answer counts it, it stays within reach.
    @Test func stoppedIsLeftOutAtZeroUnlessShown() throws {
        var counts = try #require(ProfileLibrary.placeholder(owner: true).counts)
        let unknown = LibraryMenuFacts(upNext: nil, counts: nil)
        #expect(LibraryDestination.menu(signedIn: true, counts: unknown.counts).contains(.stopped))

        counts.stopped = 0
        let none = LibraryMenuFacts(upNext: nil, counts: counts)
        #expect(!LibraryDestination.menu(signedIn: true, counts: none.counts, shown: .watching).contains(.stopped))
        #expect(LibraryDestination.menu(signedIn: true, counts: none.counts, shown: .stopped).contains(.stopped))
        #expect(LibraryDestination.menu(signedIn: true, counts: none.counts).count == LibraryDestination.menu.count - 1)

        counts.stopped = 2
        let some = LibraryMenuFacts(upNext: nil, counts: counts)
        #expect(LibraryDestination.menu(signedIn: true, counts: some.counts) == LibraryDestination.menu)

        #expect(LibraryDestination.menu(signedIn: false, counts: some.counts) == [.year])
    }
}
