import Testing
@testable import tvseries

/// A poster row fetches a short window past what shows, never the whole row.
struct RowPrefetchTests {
    @Test func aRowFetchesTheFourPostersPastTheLastOneShowing() {
        #expect(RowPrefetch.window(lastShown: 2, count: 20) == 3..<7)
        #expect(RowPrefetch.window(lastShown: 2, count: 20).count == RowPrefetch.ahead)
    }

    @Test func beforeAnyTileReportsTheWindowStartsPastTheFirst() {
        #expect(RowPrefetch.window(lastShown: 0, count: 20) == 1..<5)
    }

    @Test func theWindowStopsAtTheRowsEnd() {
        #expect(RowPrefetch.window(lastShown: 17, count: 20) == 18..<20)
        #expect(RowPrefetch.window(lastShown: 19, count: 20).isEmpty)
        #expect(RowPrefetch.window(lastShown: 25, count: 20).isEmpty)
        #expect(RowPrefetch.window(lastShown: 0, count: 0).isEmpty)
    }

    @Test(arguments: [8, 20, 40])
    func aLongRowStillFetchesOnlyTheWindow(_ count: Int) {
        for lastShown in 0..<count {
            #expect(RowPrefetch.window(lastShown: lastShown, count: count).count <= RowPrefetch.ahead)
        }
    }
}
