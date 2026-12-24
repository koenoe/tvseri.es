@testable import Core
import Foundation
import Testing

/// A page's load called off part way (its view went away: a tab switch, a
/// push, the split view rebuilding a column) is not a failure. Stored as
/// one, the page came back showing "didn't load" over a load that was fine
/// (owner, 9 Dec, on the Duo: "the failed/retry before real data loads").
@MainActor
struct ProfileCancelledLoadTests {
    enum Page: CaseIterable, Sendable {
        case overview, library, history, calendar, circle, stats

        @MainActor
        func load(_ session: ProfileSession, _ model: AppModel) async {
            switch self {
            case .overview: await session.loadOverview(model: model)
            case .library: await session.loadLibrary(model: model)
            case .history: await session.loadHistory(model: model)
            case .calendar: await session.loadCalendar(model: model)
            case .circle: await session.loadCircle(model: model)
            case .stats: await session.loadStats(year: 2025, model: model)
            }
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

    @Test(arguments: Page.allCases)
    func aLoadCalledOffIsNeverTheLoadsError(_ page: Page) async throws {
        let h = Harness()
        try await h.signIn()
        let model = h.model()
        let gate = ManualGate()
        await h.server.answerAPI { _ in (503, [:], Data()) }
        await h.server.onAPIRequest { await gate.wait() }

        let session = ProfileSession(username: "alex", region: "GB", currentYear: 2026)
        let load = Task { await page.load(session, model) }
        await gate.waitUntilEntered()
        load.cancel()
        await load.value
        await gate.release()

        #expect(page.error(session) == nil, "a cancelled \(page) load shows as failed")
    }

    /// A real failure still says so.
    @Test(arguments: Page.allCases)
    func aLoadThatFailsIsTheLoadsError(_ page: Page) async throws {
        let h = Harness()
        try await h.signIn()
        let model = h.model()
        await h.server.answerAPI { _ in (503, [:], Data()) }

        let session = ProfileSession(username: "alex", region: "GB", currentYear: 2026)
        await page.load(session, model)

        #expect(page.error(session) != nil, "a failed \(page) load must say so")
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
}
