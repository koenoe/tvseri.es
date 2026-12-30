import Testing
@testable import tvseries

struct RowPrefetchTests {
    @Test func nearestNeighboursComeFirstOnBothSides() {
        #expect(RowPrefetch.window(showing: 4...6, count: 11) == [7, 3, 8, 2, 9, 1, 10, 0])
    }

    @Test func beforeAnyTileReportsTheWindowStartsPastTheFirst() {
        #expect(RowPrefetch.window(showing: 0...0, count: 20) == [1, 2, 3, 4])
    }

    @Test func theWindowStopsAtEitherEnd() {
        #expect(RowPrefetch.window(showing: 1...3, count: 6) == [4, 0, 5])
        #expect(RowPrefetch.window(showing: 0...4, count: 5).isEmpty)
        #expect(RowPrefetch.window(showing: 0...0, count: 0).isEmpty)
    }

    @Test(arguments: [8, 20, 40])
    func aLongRowStillFetchesOnlyTheWindow(_ count: Int) {
        for index in 0..<count {
            let window = RowPrefetch.window(showing: index...index, count: count)
            let expected = (0..<count).filter { (1...RowPrefetch.ahead).contains(abs($0 - index)) }
            #expect(window.sorted() == expected)
        }
    }
}
