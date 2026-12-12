import Core
import Testing
@testable import tvseries

/// The line under a list's title says what's filtered, sorted and found.
@MainActor
struct LibraryListSummaryTests {
    private func library(shelf: ProfileLibrary.Shelf, sort: String? = nil) -> ProfileLibrary {
        var library = ProfileLibrary.placeholder(owner: true)
        library.shelf = shelf
        if let sort { library.sort = sort }
        return library
    }

    @Test func watchingLeadsWithItsStatus() throws {
        let watching = library(shelf: .watching)
        let sort = try #require(watching.sorts.first { $0.id == watching.sort } ?? watching.sorts.first)
        #expect(LibraryListSummary.text(watching, status: nil, query: "") == "All · \(sort.label)")
        #expect(LibraryListSummary.text(watching, status: .waitingToBinge, query: "") == "Waiting to binge · \(sort.label)")
        #expect(LibraryListSummary.text(watching, status: .snoozed, query: " sev ") == "Snoozed · \(sort.label) · “sev”")
    }

    @Test func otherShelvesSayOnlyTheirSortAndFind() throws {
        let finished = library(shelf: .finished)
        let sort = try #require(finished.sorts.first { $0.id == finished.sort } ?? finished.sorts.first)
        #expect(LibraryListSummary.text(finished, status: .snoozed, query: "") == sort.label)
        #expect(LibraryListSummary.text(finished, status: nil, query: "bear") == "\(sort.label) · “bear”")
    }

    @Test func anotherSortNamesItself() throws {
        let base = library(shelf: .watchlist)
        let other = try #require(base.sorts.last)
        let sorted = library(shelf: .watchlist, sort: other.id)
        #expect(LibraryListSummary.text(sorted, status: nil, query: "") == other.label)
    }

    @Test func theCountReadsAsSeries() {
        #expect(LibraryListSummary.count(1) == "1 series")
        #expect(LibraryListSummary.count(1240) == "1,240 series")
    }

    @Test func nothingSetIsNotActive() throws {
        let watching = library(shelf: .watching)
        let first = try #require(watching.sorts.first)
        let base = library(shelf: .watching, sort: first.id)
        #expect(!LibraryListSummary.isActive(base, status: nil, query: "  "))
        #expect(LibraryListSummary.isActive(base, status: .snoozed, query: ""))
        #expect(LibraryListSummary.isActive(base, status: nil, query: "sev"))
        if let other = watching.sorts.dropFirst().first {
            #expect(LibraryListSummary.isActive(library(shelf: .watching, sort: other.id), status: nil, query: ""))
        }
        // Status belongs to Watching alone.
        let finished = library(shelf: .finished, sort: library(shelf: .finished).sorts.first?.id)
        #expect(!LibraryListSummary.isActive(finished, status: .snoozed, query: ""))
    }

    /// A member's shelf names its lens first, and the lens alone is a filter.
    @Test func aMembersLensLeadsAndCountsAsAFilter() throws {
        var favourites = library(shelf: .favourites, sort: library(shelf: .favourites).sorts.first?.id)
        favourites.isOwner = false
        let sort = try #require(favourites.sorts.first)
        #expect(!LibraryListSummary.isActive(favourites, status: nil, query: ""))
        favourites.withFilter = .new
        #expect(LibraryListSummary.text(favourites, status: nil, query: "") == "New to you · \(sort.label)")
        #expect(LibraryListSummary.isActive(favourites, status: nil, query: ""))
        favourites.withFilter = .shared
        #expect(LibraryListSummary.text(favourites, status: nil, query: "") == "You both · \(sort.label)")
    }
}
