@testable import Core
import Foundation
import Testing

/// The overview's placeholder has the blocks this profile had here last
/// (overview-2; the web's `persistLanesHint`).
struct ProfileLanesHintTests {
    /// Whatever an answer held, the placeholder made from its hint holds the
    /// same: the same empty blocks, rows, Show alls and tall rows.
    @Test func thePlaceholderHoldsWhatTheAnswerDid() throws {
        var random = SeededGenerator(seed: 20_261_223)
        for owner in [true, false] {
            for _ in 0..<200 {
                let answer = try Self.answer(owner: owner, using: &random)
                let lanes = try #require(ProfileLanesHint.Lanes(answer))
                let placeholder = ProfileOverview.placeholder(owner: owner, last: lanes)
                #expect(ProfileLanesHint.Lanes(placeholder) == lanes)
                #expect(Self.hasUniqueRows(placeholder), "two rows under one id")
            }
        }
    }

    @Test func withoutAHintItIsTheBusyProfile() {
        for owner in [true, false] {
            #expect(ProfileOverview.placeholder(owner: owner, last: nil) == .placeholder(owner: owner))
        }
    }

    @Test func theLatestAnswerIsKeptPerProfile() throws {
        var hint = ProfileLanesHint(member: "m1")
        let busy = try Self.overview("owner")
        var quiet = busy
        quiet.owner?.paused?.items = []
        hint.record(busy, username: "Alex")
        hint.record(quiet, username: "alex")
        #expect(hint.lanes(of: "ALEX") == ProfileLanesHint.Lanes(quiet))
        #expect(hint.lanes(of: "mara") == nil)
    }

    @Test func aBlockThatFailedSaysNothing() throws {
        var hint = ProfileLanesHint(member: "m1")
        let busy = try Self.overview("owner")
        var failed = busy
        failed.owner?.paused = nil
        hint.record(busy, username: "alex")
        hint.record(failed, username: "alex")
        #expect(hint.lanes(of: "alex") == ProfileLanesHint.Lanes(busy))
    }

    @Test func theLatestTwentyProfilesAreKept() throws {
        var hint = ProfileLanesHint(member: "m1")
        let visitor = try Self.overview("visitor")
        for number in 1...21 { hint.record(visitor, username: "member-\(number)") }
        #expect(hint.lanes(of: "member-1") == nil)
        #expect(hint.lanes(of: "member-2") != nil)
        #expect(hint.lanes(of: "member-21") != nil)
    }

    @Test func aStoredHintIsReadOnlyForItsMemberAndVersion() throws {
        let suite = "ProfileLanesHintTests"
        let defaults = try #require(UserDefaults(suiteName: suite))
        defer { defaults.removePersistentDomain(forName: suite) }
        var hint = ProfileLanesHint(member: "m1")
        hint.record(try Self.overview("owner"), username: "alex")
        hint.save(to: defaults)
        #expect(ProfileLanesHint.load(member: "m1", from: defaults) == hint)
        #expect(ProfileLanesHint.load(member: "m2", from: defaults) == nil)

        hint.v = ProfileLanesHint.version - 1
        hint.save(to: defaults)
        #expect(ProfileLanesHint.load(member: "m1", from: defaults) == nil)

        ProfileLanesHint.clear(from: defaults)
        #expect(defaults.data(forKey: ProfileLanesHint.defaultsKey) == nil)
    }

    private static func overview(_ fixture: String) throws -> ProfileOverview {
        try JSONDecoder().decode(ProfileOverview.self, from: Contract.data("app/profile-overview/\(fixture).json"))
    }

    /// The fixture's answer with up to six rows in each block, of any kind.
    private static func answer(owner: Bool, using random: inout SeededGenerator) throws -> ProfileOverview {
        var answer = try overview(owner ? "owner" : "visitor")
        func rows<Row>(_ list: [Row]) -> [Row] {
            guard let first = list.first else { return [] }
            return Array(repeating: first, count: Int.random(in: 0...6, using: &random))
        }
        if let kept = answer.owner {
            var lanes = kept
            lanes.almostDone?.items = rows(kept.almostDone?.items ?? [])
            lanes.almostDone?.closestText = Bool.random(using: &random) ? "Closest is Placeholder, 4 episodes to go" : nil
            lanes.catchingUp?.items = rows(kept.catchingUp?.items ?? []).map { item in
                var item = item
                if Bool.random(using: &random) { item.runway = nil }
                return item
            }
            lanes.comingUp?.tickets = rows(kept.comingUp?.tickets ?? [])
            lanes.comingUp?.later = rows(kept.comingUp?.later ?? [])
            lanes.outNow?.items = rows(kept.outNow?.items ?? []).map { item in
                var item = item
                item.kind = Bool.random(using: &random) ? .seasonComplete : .episode
                return item
            }
            lanes.paused?.items = rows(kept.paused?.items ?? [])
            if Bool.random(using: &random) { lanes.seasonLedger?.shows = [] }
            if Bool.random(using: &random) {
                lanes.seasonLedger?.active = nil
            } else {
                lanes.seasonLedger?.active?.seasons = Array(repeating: .init(episodeCount: 6, runs: [], season: 1), count: Int.random(in: 1...40, using: &random))
                lanes.seasonLedger?.active?.holes = rows(kept.seasonLedger?.active?.holes ?? [])
            }
            answer.owner = lanes
        }
        if let kept = answer.visitor {
            var lanes = kept
            lanes.alsoWatching?.items = rows(kept.alsoWatching?.items ?? [])
            lanes.bothWatch?.items = rows(kept.bothWatch?.items ?? [])
            lanes.bothWatch?.sharedCount = Int.random(in: 0...200, using: &random)
            if Bool.random(using: &random) { lanes.watchingNow = nil }
            lanes.tasteSplit?.items = Array(rows(kept.tasteSplit?.items ?? []).prefix(2))
            answer.visitor = lanes
        }
        return answer
    }

    private static func hasUniqueRows(_ overview: ProfileOverview) -> Bool {
        func unique(_ rows: [some Identifiable]?) -> Bool { Set((rows ?? []).map { AnyHashable($0.id) }).count == rows?.count ?? 0 }
        let owner = overview.owner, visitor = overview.visitor
        return unique(owner?.almostDone?.items) && unique(owner?.catchingUp?.items) && unique(owner?.comingUp?.tickets)
            && unique(owner?.comingUp?.later) && unique(owner?.outNow?.items) && unique(owner?.paused?.items)
            && unique(owner?.seasonLedger?.active?.seasons) && unique(owner?.seasonLedger?.active?.holes)
            && unique(visitor?.alsoWatching?.items) && unique(visitor?.bothWatch?.items) && unique(visitor?.tasteSplit?.items)
    }
}
