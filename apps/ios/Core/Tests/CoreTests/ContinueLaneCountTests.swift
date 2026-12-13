@testable import Core
import Foundation
import Testing

/// The In progress lane's badge is the server's (`continueWatching.laneCount`,
/// the web lane's `laneCount`): every series in progress after the Up next
/// one. The app no longer works it out, and its numbers are the ones the old
/// rule (`count` less one, after the store's writes) gave.
struct ContinueLaneCountTests {
    private func member(edit: (inout [String: Any]) -> Void = { _ in }) throws -> HomeMe.ContinueWatching {
        let me = try Fixture.decode(HomeMe.self, "app/home-me/member.json") { object in
            var lane = object["continueWatching"] as? [String: Any] ?? [:]
            edit(&lane)
            object["continueWatching"] = lane
        }
        return try #require(me.continueWatching)
    }

    @Test func theBadgeIsTheServersNumber() throws {
        let lane = try member()
        #expect(lane.laneCount == 9)
        #expect(lane.laneCount == lane.count - 1)
    }

    /// A Home answer stored before the server sent the badge still draws
    /// its lane, with the same number.
    @Test func anAnswerFromBeforeTheBadgeStillDrawsItsLane() throws {
        let lane = try member { $0.removeValue(forKey: "laneCount") }
        #expect(lane.laneCount == lane.count - 1)
        let one = try member {
            $0.removeValue(forKey: "laneCount")
            $0["count"] = 1
        }
        #expect(one.laneCount == 0)
    }

    /// Every lane the server can send (count ≥ the cards drawn, up to its
    /// eight), every number of cards the store's writes take out: the badge
    /// is the old rule's, `max(0, count left − 1)`.
    @Test func theStoresWritesLeaveTheOldRulesNumber() throws {
        let cards = try member().items
        for count in 1...14 {
            for drawn in 1...min(count, cards.count) {
                let lane = HomeMe.ContinueWatching(count: count, items: Array(cards.prefix(drawn)), laneCount: max(0, count - 1))
                for left in 0...drawn {
                    let kept = Array(lane.items.prefix(left))
                    let after = lane.keeping(kept)
                    if left == 0 {
                        #expect(after == nil)
                        continue
                    }
                    let oldCount = max(0, count - (drawn - left))
                    #expect(after?.count == oldCount, "count \(count) drawn \(drawn) left \(left)")
                    #expect(after?.laneCount == max(0, oldCount - 1), "count \(count) drawn \(drawn) left \(left)")
                }
            }
        }
    }
}
