@testable import Core
import Foundation
import Testing

/// A failed page's Try again (`ProfileSession.retry`), the web's `TryAgain`
/// in a transition: the failure stands while the page reads again, so its
/// card stays with "Loading…", and gives way only to the answer. Any other
/// read clears it as it starts (its ghost, as before).
@MainActor
struct ProfileRetryTests {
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
        var first = try #require(try JSONSerialization.jsonObject(with: Contract.data("app/profile-history/owner.json")) as? [String: Any])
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
    }
}
