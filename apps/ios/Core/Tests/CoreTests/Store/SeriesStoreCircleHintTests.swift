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
        let h = Harness()
        try await h.signIn()
        try await h.answerMe()
        let model = h.model()
        await model.refresh()
        #expect(model.circleRowReserve(seriesID: bear) == .nothing)

        model.seriesStore.receive(bear, me: try Self.me(circle: ["favourite", "wants", "watching"]))

        #expect(model.circleRowReserve(seriesID: bear) == .row(CircleRowHint.Row(people: 3, taste: 2)))
        // The next launch reserves it before any answer.
        #expect(h.model().circleRowReserve(seriesID: bear) == .row(CircleRowHint.Row(people: 3, taste: 2)))

        model.seriesStore.receive(bear, me: try Self.me(circle: []))

        #expect(model.circleRowReserve(seriesID: bear) == .nothing)
    }

    @Test func signedOutTheStoreTeachesNothing() async throws {
        let h = Harness()
        let model = h.model()

        model.seriesStore.receive(bear, me: try Self.me(circle: ["favourite"]))

        #expect(model.circleRowReserve(seriesID: bear) == .nothing)
        #expect(h.defaults.data(forKey: CircleRowHint.defaultsKey) == nil)
    }

    /// A member answer with these circle states.
    private static func me(circle states: [String]) throws -> SeriesMe {
        var json = try #require(JSONSerialization.jsonObject(with: Contract.data("app/series-me/partway.json")) as? [String: Any])
        json["circle"] = states.enumerated().map { index, state in
            ["id": "p\(index)", "sharedCount": 3, "sharedLine": "3 shared series", "state": state, "username": "person\(index)"] as [String: Any]
        }
        return try JSONDecoder().decode(SeriesMe.self, from: JSONSerialization.data(withJSONObject: json))
    }
}
