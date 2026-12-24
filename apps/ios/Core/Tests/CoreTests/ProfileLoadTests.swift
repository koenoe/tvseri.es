@testable import Core
import Foundation
import Testing

/// How each profile page's read ends: called off, failed and tried again,
/// or a day old.
@MainActor
struct ProfileLoadTests {
    enum Page: CaseIterable, Sendable {
        case overview, library, history, calendar, circle, stats

        var section: ProfileSection {
            switch self {
            case .overview: .overview
            case .library: .library
            case .history: .history
            case .calendar: .calendar
            case .circle: .circle
            case .stats: .stats
            }
        }

        var fixture: String {
            switch self {
            case .overview: "app/profile-overview/owner.json"
            case .library: "app/profile-library/owner.json"
            case .history: "app/profile-history/owner.json"
            case .calendar: "app/profile-calendar/owner.json"
            case .circle: "app/profile-circle/owner.json"
            case .stats: "app/profile-stats/year.json"
            }
        }

        @MainActor
        func load(_ session: ProfileSession, _ model: AppModel) async {
            await session.load(section, model: model, force: true)
        }

        @MainActor
        func error(_ session: ProfileSession) -> LoadError? {
            switch self {
            case .overview: session.overviewError
            case .library: session.libraryError
            case .history: session.historyError
            case .calendar: session.calendarError
            case .circle: session.circleError
            case .stats: session.statsError
            }
        }
    }

    /// A session on the stats fixture's year, so every page reads its answer.
    private static func session() -> ProfileSession {
        let session = ProfileSession(username: "alex", region: "GB", currentYear: 2026)
        session.selectedStatsYear = 2025
        return session
    }

    // MARK: Called off

    /// A page's load called off part way (its view went away: a tab switch, a
    /// push, the split view rebuilding a column) is not a failure. Stored as
    /// one, the page came back showing "didn't load" over a load that was fine
    /// (owner, 9 Dec, on the Duo: "the failed/retry before real data loads").
    /// A plain read, as a tab switch cancels it.
    @Test(arguments: Page.allCases)
    func aLoadCalledOffIsNeverTheLoadsError(_ page: Page) async throws {
        let h = Harness()
        try await h.signIn()
        let model = h.model()
        let gate = ManualGate()
        await h.server.answerAPI { _ in (503, [:], Data()) }
        await h.server.onAPIRequest { await gate.wait() }

        let session = Self.session()
        let load = Task { await session.load(page.section, model: model, force: false) }
        await gate.waitUntilEntered()
        load.cancel()
        await load.value
        await gate.release()

        #expect(page.error(session) == nil, "a cancelled \(page) load shows as failed")
    }

    /// A page left and opened again at once: the read its first visit called
    /// off is no longer one to wait on.
    @Test func overviewOpenedAsItsReadIsCalledOffReadsAgain() async throws {
        let h = Harness()
        try await h.signIn()
        let model = h.model()
        let gate = ManualGate()
        let overview = try Contract.data("app/profile-overview/visitor.json")
        await h.server.answerAPI { _ in (200, [:], overview) }
        await h.server.onAPIRequest { await gate.wait() }

        let session = ProfileSession(username: "juno", region: "GB", currentYear: 2026)
        let left = Task { await session.loadOverview(model: model) }
        await gate.waitUntilEntered()
        // Both are queued on the main actor in this order: the first caller
        // leaving, then the page back again.
        left.cancel()
        let back = Task { await session.loadOverview(model: model) }
        await left.value
        await gate.release()
        await back.value

        #expect(session.overview != nil)
    }

    // MARK: Try again

    /// A failed page's Try again (`ProfileSession.retry`), the web's `TryAgain`
    /// in a transition: the failure stands while the page reads again, so its
    /// card stays with "Loading…", and gives way only to the answer.
    @Test(arguments: Page.allCases)
    func aTryAgainKeepsTheFailureUntilTheAnswerLands(_ page: Page) async throws {
        let h = Harness()
        try await h.signIn()
        let model = h.model()
        await h.server.answerAPI { _ in (503, [:], Data()) }
        let session = Self.session()
        await page.load(session, model)
        #expect(page.error(session) != nil)

        let answer = try Contract.data(page.fixture)
        let gate = ManualGate()
        await h.server.answerAPI { _ in (200, [:], answer) }
        await h.server.onAPIRequest { await gate.wait() }
        let retry = Task { await session.retry(page.section, model: model) }
        await gate.waitUntilEntered()

        #expect(page.error(session) != nil, "\(page): the failure gave way before the answer")

        await gate.release()
        await retry.value
        #expect(page.error(session) == nil, "\(page): the answer didn't clear the failure")
    }

    @Test(arguments: Page.allCases)
    func aTryAgainThatFailsAgainStillSaysSo(_ page: Page) async throws {
        let h = Harness()
        try await h.signIn()
        let model = h.model()
        await h.server.answerAPI { _ in (503, [:], Data()) }
        let session = Self.session()
        await page.load(session, model)

        await session.retry(page.section, model: model)

        #expect(page.error(session) != nil, "\(page): a second failure must say so")
    }

    /// Any read but Try again starts from the ghost.
    @Test(arguments: Page.allCases)
    func anotherReadClearsTheFailureAsItStarts(_ page: Page) async throws {
        let h = Harness()
        try await h.signIn()
        let model = h.model()
        await h.server.answerAPI { _ in (503, [:], Data()) }
        let session = Self.session()
        await page.load(session, model)

        let gate = ManualGate()
        await h.server.onAPIRequest { await gate.wait() }
        let load = Task { await page.load(session, model) }
        await gate.waitUntilEntered()

        #expect(page.error(session) == nil, "\(page): a read kept the last failure")

        await gate.release()
        await load.value
    }

    /// The next page's failure stands while its Try again reads, too.
    @Test func olderHistoryFailureStandsWhileItsTryAgainReads() async throws {
        let h = Harness()
        try await h.signIn()
        let model = h.model()
        var first = try Fixture.object("app/profile-history/owner.json")
        first["nextCursor"] = "c2"
        let firstPage = try JSONSerialization.data(withJSONObject: first)
        await h.server.answerAPI { request in
            request.url?.query()?.contains("cursor=") == true ? (503, [:], Data()) : (200, [:], firstPage)
        }
        let session = Self.session()
        await session.loadHistory(model: model)
        await session.loadMoreHistory(model: model)
        #expect(session.historyMoreFailed)

        first["nextCursor"] = NSNull()
        let lastPage = try JSONSerialization.data(withJSONObject: first)
        let gate = ManualGate()
        await h.server.answerAPI { _ in (200, [:], lastPage) }
        await h.server.onAPIRequest { await gate.wait() }
        let more = Task { await session.loadMoreHistory(model: model) }
        await gate.waitUntilEntered()

        #expect(session.historyMoreFailed)

        await gate.release()
        await more.value
        #expect(!session.historyMoreFailed)
        #expect(session.history?.nextCursor == nil)
    }

    // MARK: A day old

    /// A profile page's answer carries its day (Calendar's Today, Overview's
    /// "Tonight", a ticket's days to go): once the UTC day turns it is stale
    /// and the page reads again on its next appearance (STATE-GAPS row 21; the
    /// web reads a profile on every visit).
    @Test(arguments: [Page.overview, .calendar, .stats])
    func aPageReadYesterdayReadsAgain(_ page: Page) async throws {
        let h = Harness()
        try await h.signIn(validFor: 7 * 24 * 60 * 60)
        let model = h.model()
        let answer = try Contract.data(page.fixture)
        await h.server.answerAPI { _ in (200, [:], answer) }
        // The Stats fixture's year, as this year.
        let session = ProfileSession(username: "alex", region: "GB", currentYear: 2025)

        await session.load(page.section, model: model, force: false)
        let first = await h.server.apiCalls.count
        // Later the same UTC day: the copy holds.
        h.clock.advance(by: 60 * 60)
        await session.load(page.section, model: model, force: false)
        #expect(await h.server.apiCalls.count == first, "\(page): read again the same day")

        // Past UTC midnight (the clock starts at 12:00): a new day.
        h.clock.advance(by: 12 * 60 * 60)
        await session.load(page.section, model: model, force: false)
        #expect(await h.server.apiCalls.count == first + 1, "\(page): a day-old answer wasn't read again")
        await session.load(page.section, model: model, force: false)
        #expect(await h.server.apiCalls.count == first + 1, "\(page): read twice in one day")
    }

    /// A year that is over changes with no day: only a write reads it again.
    @Test func aPastYearsStatsOutliveTheDay() async throws {
        let h = Harness()
        try await h.signIn(validFor: 7 * 24 * 60 * 60)
        let model = h.model()
        let answer = try Fixture.data("app/profile-stats/year.json") { object in
            object["isCurrentYear"] = false
            object["year"] = 2020
        }
        await h.server.answerAPI { _ in (200, [:], answer) }
        let session = ProfileSession(username: "alex", region: "GB")
        await session.loadStats(year: 2020, model: model)
        let first = await h.server.apiCalls.count

        h.clock.advance(by: 36 * 60 * 60)
        await session.loadStats(model: model)
        #expect(await h.server.apiCalls.count == first)
    }

    /// Without a connection, tiles of the shelf before are nothing to show
    /// for the one asked for.
    @Test func anotherShelfsTilesAreNothingKeptForThisOne() async throws {
        let h = Harness()
        try await h.signIn()
        let model = h.model()
        let watching = try Contract.data("app/profile-library/owner.json")
        await h.server.answerAPI { _ in (200, [:], watching) }
        let session = ProfileSession(username: "alex", region: "GB")
        await session.loadLibrary(model: model)
        let shown = try #require(session.library?.shelf)
        #expect(!session.isOffline(.library))

        await h.server.failAPI(with: URLError(.notConnectedToInternet))
        await session.loadLibrary(model: model)
        #expect(!session.isOffline(.library), "its own tiles are kept")
        let other = try #require(ProfileLibrary.Shelf.allCases.first { $0 != shown })
        await session.selectShelf(other, model: model)
        #expect(session.isOffline(.library))
    }
}
