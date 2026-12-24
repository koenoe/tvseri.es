@testable import Core
import Foundation
import Testing

/// Your circle's reserved row learns each series from the store: every
/// series answer that lands there (a read or a mark's) updates the member's
/// `CircleRowHint`, kept for the next launch.
@MainActor
struct SeriesStoreCircleHintTests {
    private let bear = 136_315

    @Test func aSeriesTheStoreReceivesTeachesTheCircleRowItsShape() async throws {
        let (h, model) = try await Harness.signedIn()
        #expect(model.circleRowReserve(seriesID: bear) == .nothing)

        model.seriesStore.receive(bear, me: try Fixture.seriesMe(circle: ["favourite", "wants", "watching"]))

        #expect(model.circleRowReserve(seriesID: bear) == .row(CircleRowHint.Row(people: 3, taste: 2)))
        // The next launch reserves it before any answer.
        #expect(h.model().circleRowReserve(seriesID: bear) == .row(CircleRowHint.Row(people: 3, taste: 2)))

        model.seriesStore.receive(bear, me: try Fixture.seriesMe(circle: []))

        #expect(model.circleRowReserve(seriesID: bear) == .nothing)
    }

    @Test func signedOutTheStoreTeachesNothing() async throws {
        let h = Harness()
        let model = h.model()

        model.seriesStore.receive(bear, me: try Fixture.seriesMe(circle: ["favourite"]))

        #expect(model.circleRowReserve(seriesID: bear) == .nothing)
        #expect(h.defaults.data(forKey: CircleRowHint.defaultsKey) == nil)
    }
}
