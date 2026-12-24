@testable import Core
import Foundation
import Synchronization
import Testing

/// How profile pages follow writes: each page keeps its own write
/// generation, read before its request (F8); follows flip at once and back
/// (architecture #6); a diary row split by a page keeps both halves' facts.
@MainActor
struct ProfileSessionWriteTests {
    /// Reads per path.
    private final class Reads: Sendable {
        private let paths = Mutex<[String: Int]>([:])
        func add(_ path: String) { paths.withLock { $0[path, default: 0] += 1 } }
        func count(_ path: String) -> Int { paths.withLock { $0[path] ?? 0 } }
    }

    private static let overviewPath = "/api/app/u/juno/overview"
    private static let calendarPath = "/api/app/u/juno/calendar"

    private func answering(_ h: Harness, reads: Reads, follow: @escaping @Sendable () -> Int = { 200 }) async throws {
        let overview = try Contract.data("app/profile-overview/visitor.json")
        let calendar = try Contract.data("app/profile-calendar/visitor.json")
        let followed = try Contract.data("app/profile-follow/following.json")
        await h.server.answerAPI { request in
            let path = request.url?.path() ?? ""
            reads.add(path)
            switch path {
            case Self.overviewPath: return (200, [:], overview)
            case Self.calendarPath: return (200, [:], calendar)
            case "/api/app/u/kai/follow", "/api/app/u/juno/follow":
                let status = follow()
                return (status, [:], status == 200 ? followed : Data())
            default: return (404, [:], Data())
            }
        }
    }

    // MARK: F8

    @Test func eachPageKeepsItsOwnWriteGeneration() async throws {
        let h = Harness()
        try await h.signIn()
        let reads = Reads()
        try await answering(h, reads: reads)
        let model = h.model()
        let session = ProfileSession(username: "juno", region: "GB")

        await session.loadOverview(model: model)
        await session.loadCalendar(model: model)
        model.profileStore.notifyLibraryChanged()

        // Overview reloads and takes the new generation...
        await session.loadOverview(model: model)
        #expect(reads.count(Self.overviewPath) == 2)
        // ...which never marks the calendar's older answer as seen.
        await session.loadCalendar(model: model)
        #expect(reads.count(Self.calendarPath) == 2)
        // Both current now: no more reads.
        await session.loadOverview(model: model)
        await session.loadCalendar(model: model)
        #expect(reads.count(Self.overviewPath) == 2)
        #expect(reads.count(Self.calendarPath) == 2)
    }

    @Test func aWriteLandingWhileAReadIsOutIsNotSeenByIt() async throws {
        let h = Harness()
        try await h.signIn()
        let reads = Reads()
        try await answering(h, reads: reads)
        let model = h.model()
        let session = ProfileSession(username: "juno", region: "GB")
        let gate = ManualGate()

        await h.server.onAPIRequest { await gate.wait() }
        async let first: Void = session.loadOverview(model: model)
        await gate.waitUntilEntered()
        model.profileStore.notifyLibraryChanged()
        await h.server.onAPIRequest {}
        await gate.release()
        await first

        #expect(session.isStale(.overview, model: model))
        await session.loadOverview(model: model)
        #expect(reads.count(Self.overviewPath) == 2)
    }

    enum Page: CaseIterable, Sendable {
        case overview, calendar, circle

        var section: ProfileSection {
            switch self {
            case .overview: .overview
            case .calendar: .calendar
            case .circle: .circle
            }
        }

        var fixture: String {
            switch self {
            case .overview: "app/profile-overview/visitor.json"
            case .calendar: "app/profile-calendar/visitor.json"
            case .circle: "app/profile-circle/visitor.json"
            }
        }

        /// The fixture as the server answers it before the write (`count` 1)
        /// or after it (2).
        func answer(_ count: Int) throws -> Data {
            try Fixture.data(fixture) { object in
                switch self {
                case .overview:
                    var identity = object["identity"] as? [String: Any] ?? [:]
                    identity["episodesCount"] = count
                    object["identity"] = identity
                case .calendar: object["today"] = "2026-11-0\(count)"
                case .circle: object["followingCount"] = count
                }
            }
        }

        @MainActor
        func shown(_ session: ProfileSession) -> Int? {
            switch self {
            case .overview: session.overview?.identity.episodesCount
            case .calendar: session.calendar.flatMap { Int($0.today.suffix(1)) }
            case .circle: session.circle?.followingCount
            }
        }
    }

    /// A read that left before a write and lands after the one read again
    /// for it: the page keeps the newer answer, and stays current.
    @Test(arguments: Page.allCases)
    func anAnswerThatLeftBeforeAWriteNeverReplacesTheOneReadAfterIt(_ page: Page) async throws {
        let h = Harness()
        try await h.signIn()
        let model = h.model()
        let session = ProfileSession(username: "juno", region: "GB")
        let gate = ManualGate()
        let (before, after) = (try page.answer(1), try page.answer(2))
        let arrived = Mutex(0)
        let answered = Mutex(0)
        await h.server.onAPIRequest {
            // The first request waits; the one after the write goes through.
            if arrived.withLock({ $0 += 1; return $0 }) == 1 { await gate.wait() }
        }
        await h.server.answerAPI { _ in
            (200, [:], answered.withLock { $0 += 1; return $0 } == 1 ? after : before)
        }

        let first = Task { await session.load(page.section, model: model, force: false) }
        await gate.waitUntilEntered()
        model.profileStore.notifyLibraryChanged()
        await session.load(page.section, model: model, force: true)
        #expect(page.shown(session) == 2)

        await gate.release()
        await first.value

        #expect(page.shown(session) == 2)
        #expect(!session.isStale(page.section, model: model))
    }

    // MARK: Follow

    @Test func aFollowFlipsEveryPlaceAtOnceAndBackWhenItFails() async throws {
        let h = Harness()
        try await h.signIn()
        let reads = Reads()
        let status = Mutex(502)
        try await answering(h, reads: reads) { status.withLock { $0 } }
        let model = h.model()
        let session = ProfileSession(username: "juno", region: "GB")
        await session.loadOverview(model: model)
        let gate = ManualGate()
        await h.server.onAPIPath { path in
            if path == "/api/app/u/kai/follow" { await gate.wait() }
        }

        async let result = session.toggleFollow("kai", currentlyFollowing: false, model: model)
        await gate.waitUntilEntered()
        #expect(model.profileStore.isFollowing("kai", fallback: false))
        #expect(model.profileStore.isFollowPending("kai"))
        await gate.release()

        #expect(await result == false)
        #expect(!model.profileStore.isFollowing("kai", fallback: false))
        #expect(!model.profileStore.isFollowPending("kai"))
        // A row knows no follower count: none is made up for it.
        #expect(model.profileStore.followState(for: "kai") == nil)
    }

    @Test func theHeaderCountMovesByOneWhileItsFollowIsOut() async throws {
        let h = Harness()
        try await h.signIn()
        let reads = Reads()
        let status = Mutex(200)
        try await answering(h, reads: reads) { status.withLock { $0 } }
        let model = h.model()
        let session = ProfileSession(username: "juno", region: "GB")
        await session.loadOverview(model: model)
        let before = try #require(session.identity)
        let gate = ManualGate()
        await h.server.onAPIPath { path in
            if path == "/api/app/u/juno/follow" { await gate.wait() }
        }

        async let result = session.toggleFollow("juno", currentlyFollowing: before.following ?? false, model: model)
        await gate.waitUntilEntered()
        #expect(session.identity?.following == !(before.following ?? false))
        #expect(session.identity?.followersCount == before.followersCount + ((before.following ?? false) ? -1 : 1))
        #expect(session.isTogglingFollow)
        await gate.release()

        #expect(await result)
        #expect(!session.isTogglingFollow)

        // One the server refuses goes back to what the last answer said.
        let answered = try #require(session.identity)
        status.withLock { $0 = 502 }
        #expect(await !session.toggleFollow("juno", currentlyFollowing: answered.following ?? false, model: model))
        #expect(session.identity?.following == answered.following)
        #expect(session.identity?.followersCount == answered.followersCount)
    }

    // MARK: History rows split by a page

    @Test func aSplitRowFromTwoSourcesKeepsEachEpisodesSource() throws {
        let history = try JSONSerialization.jsonObject(with: Contract.data("app/profile-history/owner.json")) as? [String: Any]
        let months = try #require(history?["months"] as? [[String: Any]])
        let days = try #require(months.first?["days"] as? [[String: Any]])
        var rowObject = try #require((days.first?["rows"] as? [[String: Any]])?.first)
        let head = try JSONDecoder().decode(ProfileHistory.Row.self, from: JSONSerialization.data(withJSONObject: rowObject))

        var episode = try #require((rowObject["episodes"] as? [[String: Any]])?.first)
        episode["episode"] = 0
        episode["code"] = "S02E00"
        episode["key"] = "2:0:1794430000000"
        rowObject["episodes"] = [episode]
        rowObject["source"] = ["id": "prime-sync", "label": "Prime Video sync", "logo": "", "name": "Prime Video"]
        let tail = try JSONDecoder().decode(ProfileHistory.Row.self, from: JSONSerialization.data(withJSONObject: rowObject))

        let merged = head.merging(tail)

        #expect(merged.source == nil)
        #expect(merged.episodes.map(\.code) == ["S02E00", "S02E01"])
        #expect(merged.episodes.map { $0.source?.label } == ["Prime Video sync", "Netflix sync"])
        // Two watch times: not one bulk mark.
        #expect(!merged.bulk)
        #expect(merged.runtimeText == "1h 56m")
    }

    /// A day split by a page adds up the server's minutes of the episodes
    /// it joins, each once, never the rows' words.
    @Test func aSplitRowAddsUpItsEpisodesMinutesOnce() throws {
        let history = try JSONSerialization.jsonObject(with: Contract.data("app/profile-history/owner.json")) as? [String: Any]
        let months = try #require(history?["months"] as? [[String: Any]])
        let days = try #require(months.first?["days"] as? [[String: Any]])
        var rowObject = try #require((days.first?["rows"] as? [[String: Any]])?.first)
        let head = try JSONDecoder().decode(ProfileHistory.Row.self, from: JSONSerialization.data(withJSONObject: rowObject))
        #expect(head.runtimeMinutes == 58)

        let same = try #require((rowObject["episodes"] as? [[String: Any]])?.first)
        var earlier = same
        earlier["episode"] = 0
        earlier["code"] = "S02E00"
        earlier["key"] = "2:0:1794434400000"
        earlier["runtimeText"] = "about an hour"
        earlier["runtimeMinutes"] = 61
        // The tail repeats the head's episode: it joins once.
        rowObject["episodes"] = [earlier, same]
        rowObject["runtimeText"] = "words the app doesn't read"
        rowObject["runtimeMinutes"] = 119
        let tail = try JSONDecoder().decode(ProfileHistory.Row.self, from: JSONSerialization.data(withJSONObject: rowObject))

        let merged = head.merging(tail)

        #expect(merged.episodes.map(\.code) == ["S02E00", "S02E01"])
        #expect(merged.runtimeMinutes == 119)
        #expect(merged.runtimeText == "1h 59m")
    }
}
