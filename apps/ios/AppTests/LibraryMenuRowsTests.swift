import Core
import Testing
@testable import tvseries

/// Which rows the Library's menu shows, by what the answers count.
@MainActor
struct LibraryMenuRowsTests {
    private static func counts(stopped: Int, upToDate: Int) throws -> ProfileLibrary.Counts {
        var counts = try #require(ProfileLibrary.placeholder(owner: true).counts)
        counts.stopped = stopped
        counts.upToDate = upToDate
        return counts
    }

    /// Stopped is left out at 0 (the web's `shelvesFor`), unless it's the
    /// page shown; before any shelf answer counts it, it stays within reach.
    @Test func stoppedIsLeftOutAtZeroUnlessShown() throws {
        #expect(LibraryDestination.menu(signedIn: true) == LibraryDestination.menu)
        let none = try Self.counts(stopped: 0, upToDate: 3)
        #expect(LibraryDestination.menu(signedIn: true, counts: none, shown: .watching) == LibraryDestination.menu.filter { $0 != .stopped })
        #expect(LibraryDestination.menu(signedIn: true, counts: none, shown: .stopped) == LibraryDestination.menu)
        let some = try Self.counts(stopped: 2, upToDate: 3)
        #expect(LibraryDestination.menu(signedIn: true, counts: some) == LibraryDestination.menu)
        #expect(LibraryDestination.menu(signedIn: false, counts: some) == [.year])
    }

    /// Up to date shows at 0 too, and before any answer counts it, so the
    /// answer adds no row (a member's landing jumped, 12 Dec).
    @Test(arguments: [0, 3])
    func upToDateShowsBeforeAndOnceCounted(_ upToDate: Int) throws {
        let counted = try Self.counts(stopped: 2, upToDate: upToDate)
        #expect(LibraryDestination.menu(signedIn: true).contains(.upToDate))
        #expect(LibraryDestination.menu(signedIn: true, counts: counted) == LibraryDestination.menu(signedIn: true))
    }
}
