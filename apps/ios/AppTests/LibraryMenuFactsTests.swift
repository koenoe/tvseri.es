import Core
import Testing
@testable import tvseries

/// The menu's rows speak only from answers the app holds.
@MainActor
struct LibraryMenuFactsTests {
    @Test func nothingLoadedSaysNothing() {
        let facts = LibraryMenuFacts(upNext: nil, counts: nil, username: nil)
        #expect(facts.subtitles.isEmpty)
        #expect(facts.counts.isEmpty)
    }

    @Test func upNextNamesItsSeriesAndWatchingTheFirstThree() throws {
        let items = try #require(ProfileOverview.placeholder(owner: true).owner?.upNext?.items)
        try #require(!items.isEmpty)
        let facts = LibraryMenuFacts(upNext: items, counts: nil, username: "alex")
        #expect(facts.subtitles[.upNext] == "\(items[0].title) \(items[0].code)")
        #expect(facts.subtitles[.watching] == items.prefix(3).map(\.title).joined(separator: ", "))
        #expect(facts.subtitles[.profile] == "@alex")
    }

    @Test func anEmptyUpNextSaysSo() {
        let facts = LibraryMenuFacts(upNext: [], counts: nil, username: nil)
        #expect(facts.subtitles[.upNext] == "Nothing in progress")
        #expect(facts.subtitles[.watching] == nil)
    }

    @Test func everyShelfRowTakesItsCount() throws {
        let counts = try #require(ProfileLibrary.placeholder(owner: true).counts)
        let facts = LibraryMenuFacts(upNext: nil, counts: counts, username: nil)
        #expect(facts.counts[.watching] == counts.watching)
        #expect(facts.counts[.watchlist] == counts.watchlist)
        #expect(facts.counts[.finished] == counts.finished)
        #expect(facts.counts[.favourites] == counts.favourites)
        #expect(facts.counts[.stopped] == counts.stopped)
        #expect(facts.counts[.calendar] == nil)
        #expect(facts.counts[.upNext] == nil)
    }
}
