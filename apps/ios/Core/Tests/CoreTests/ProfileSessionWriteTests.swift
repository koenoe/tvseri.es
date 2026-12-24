@testable import Core
import Foundation
import Synchronization
import Testing

/// How profile pages follow writes: each page keeps its own write
/// generation, read before its request (F8); follows flip at once and back
/// (architecture #6); a diary row split by a page keeps both halves' facts.
@MainActor
struct ProfileSessionWriteTests {
    private static let overviewPath = "/api/app/u/juno/overview"
    private static let calendarPath = "/api/app/u/juno/calendar"

    private func answering(_ h: Harness, follow: @escaping @Sendable () -> Int = { 200 }) async throws {
        let overview = try Contract.data("app/profile-overview/visitor.json")
        let calendar = try Contract.data("app/profile-calendar/visitor.json")
        let followed = try Contract.data("app/profile-follow/following.json")
        await h.server.answerAPI { request in
            switch request.url?.path() {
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
        try await answering(h)
        let model = h.model()
        let session = ProfileSession(username: "juno", region: "GB")

        await session.loadOverview(model: model)
        await session.loadCalendar(model: model)
        model.profileStore.notifyLibraryChanged()

        // Overview reloads and takes the new generation...
        await session.loadOverview(model: model)
        #expect(await h.server.requests(to: Self.overviewPath).count == 2)
        // ...which never marks the calendar's older answer as seen.
        await session.loadCalendar(model: model)
        #expect(await h.server.requests(to: Self.calendarPath).count == 2)
        // Both current now: no more reads.
        await session.loadOverview(model: model)
        await session.loadCalendar(model: model)
        #expect(await h.server.requests(to: Self.overviewPath).count == 2)
        #expect(await h.server.requests(to: Self.calendarPath).count == 2)
    }

    @Test func aWriteLandingWhileAReadIsOutIsNotSeenByIt() async throws {
        let h = Harness()
        try await h.signIn()
        try await answering(h)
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
        #expect(await h.server.requests(to: Self.overviewPath).count == 2)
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
        let status = Mutex(502)
        try await answering(h) { status.withLock { $0 } }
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
        let status = Mutex(200)
        try await answering(h) { status.withLock { $0 } }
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

    /// The count is the page's own, moved by one, never one the write's
    /// answer carries: the API counts a follow a moment after it. A later
    /// read that holds the follow stands as it is.
    @Test func aSavedFollowMovesTheCountByOneUntilAReadHoldsIt() async throws {
        let h = Harness()
        try await h.signIn()
        let read = Mutex((followers: 41, following: false))
        let overviewPath = Self.overviewPath
        await h.server.answerAPI { request in
            if request.url?.path() == overviewPath {
                let now = read.withLock { $0 }
                return (200, [:], (try? Fixture.data("app/profile-overview/visitor.json") { object in
                    var identity = object["identity"] as? [String: Any] ?? [:]
                    identity["followersCount"] = now.followers
                    identity["following"] = now.following
                    object["identity"] = identity
                }) ?? Data())
            }
            return (200, [:], Data(#"{"followerCount":1,"following":true}"#.utf8))
        }
        let model = h.model()
        let session = ProfileSession(username: "juno", region: "GB")
        await session.loadOverview(model: model)

        #expect(await session.toggleFollow("juno", currentlyFollowing: false, model: model))
        #expect(session.identity?.following == true)
        #expect(session.identity?.followersCount == 42)

        // Two more joined since.
        read.withLock { $0 = (44, true) }
        await session.loadOverview(model: model, force: true)
        #expect(session.identity?.followersCount == 44)
    }

    // MARK: Stats in an outage

    /// An answer with parts missing never covers the year already read, on
    /// the page or on the device; without one it shows, those parts nil.
    @Test func aDegradedStatsAnswerNeverReplacesAGoodOne() async throws {
        let h = Harness()
        try await h.signIn()
        let good = try Contract.data("app/profile-stats/year.json")
        let outage = try Contract.data("app/profile-stats/outage.json")
        let isOut = Mutex(true)
        await h.server.answerAPI { _ in (200, [:], isOut.withLock { $0 } ? outage : good) }

        let first = ProfileSession(username: "lena", region: "GB", currentYear: 2025)
        await first.loadStats(year: 2025, model: h.model())
        let partial = try #require(first.stats)
        #expect(partial.degraded && partial.genres == nil && partial.services == nil && partial.everyDay == nil)
        #expect(partial.shows != nil)

        // The next visit asks again, no write in between.
        isOut.withLock { $0 = false }
        let model = h.model()
        await first.loadStats(year: 2025, model: model)
        #expect(first.stats?.degraded == false)
        #expect(first.stats?.genres != nil)

        isOut.withLock { $0 = true }
        await first.loadStats(year: 2025, model: model, force: true)
        #expect(first.stats?.genres != nil)
        let later = ProfileSession(username: "lena", region: "GB", currentYear: 2025)
        await later.loadStats(year: 2025, model: h.model())
        #expect(later.stats?.genres != nil)
    }

    // MARK: History rows split by a page

    @Test func aSplitRowFromTwoSourcesKeepsEachEpisodesSource() throws {
        let history = try Fixture.object("app/profile-history/owner.json")
        let months = try #require(history["months"] as? [[String: Any]])
        let days = try #require(months.first?["days"] as? [[String: Any]])
        var rowObject = try #require((days.first?["rows"] as? [[String: Any]])?.first)
        let head = try Fixture.decode(ProfileHistory.Row.self, rowObject)

        var episode = try #require((rowObject["episodes"] as? [[String: Any]])?.first)
        episode["episode"] = 0
        episode["code"] = "S02E00"
        episode["key"] = "2:0:1794430000000"
        rowObject["episodes"] = [episode]
        rowObject["source"] = ["id": "prime-sync", "label": "Prime Video sync", "logo": "", "name": "Prime Video"]
        let tail = try Fixture.decode(ProfileHistory.Row.self, rowObject)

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
        let history = try Fixture.object("app/profile-history/owner.json")
        let months = try #require(history["months"] as? [[String: Any]])
        let days = try #require(months.first?["days"] as? [[String: Any]])
        var rowObject = try #require((days.first?["rows"] as? [[String: Any]])?.first)
        let head = try Fixture.decode(ProfileHistory.Row.self, rowObject)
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
        let tail = try Fixture.decode(ProfileHistory.Row.self, rowObject)

        let merged = head.merging(tail)

        #expect(merged.episodes.map(\.code) == ["S02E00", "S02E01"])
        #expect(merged.runtimeMinutes == 119)
        #expect(merged.runtimeText == "1h 59m")
    }
}
