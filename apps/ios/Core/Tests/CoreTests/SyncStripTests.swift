import Core
import Foundation
import Testing

/// Home's first-sync strip (spec §1.5), as the server sends it beside the
/// sync note: its two lines in parts, the count that rolls, the posters
/// landed so far and the pass it opens.
struct SyncStripTests {
    @Test func aFirstSyncUnderWayReadsAsItsStrip() throws {
        let me = try JSONDecoder().decode(HomeMe.self, from: Contract.data("app/home-me/member-first-sync.json"))
        let strip = try #require(me.syncStrip)
        #expect(strip.kind == .running)
        #expect(strip.service == "netflix")
        #expect(strip.title.map(\.text).joined() == "Netflix is bringing in your history")
        #expect(strip.line.map(\.text).joined() == "9 episodes so far")
        #expect(strip.count == 9)
        #expect(strip.posters.map(\.title) == ["The Bear"])
        #expect(strip.running != nil)
    }

    /// A later kind draws nothing, never a failed Home
    @Test func aStripThisBuildCantReadIsLeftOut() throws {
        let me = try Fixture.decode(HomeMe.self, "app/home-me/member-first-sync.json") { object in
            var strip = object["syncStrip"] as! [String: Any]
            strip["count"] = "nine"
            object["syncStrip"] = strip
        }
        #expect(me.syncStrip == nil)
    }

    @Test func noStripWithoutAFirstSync() throws {
        let me = try JSONDecoder().decode(HomeMe.self, from: Contract.data("app/home-me/member.json"))
        #expect(me.syncStrip == nil)
    }
}
