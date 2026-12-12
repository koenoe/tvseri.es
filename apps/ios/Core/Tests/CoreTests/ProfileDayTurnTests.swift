@testable import Core
import Foundation
import Testing

/// A profile page's answer carries its day (Calendar's Today, Overview's
/// "Tonight", a ticket's days to go): once the UTC day turns it is stale
/// and the page reads again on its next appearance (STATE-GAPS row 21; the
/// web reads a profile on every visit).
@MainActor
struct ProfileDayTurnTests {
    enum Page: CaseIterable, Sendable {
        case overview, calendar

        var fixture: String {
            switch self {
            case .overview: "app/profile-overview/owner.json"
            case .calendar: "app/profile-calendar/owner.json"
            }
        }

        var section: ProfileSection {
            switch self {
            case .overview: .overview
            case .calendar: .calendar
            }
        }
    }

    @Test(arguments: Page.allCases)
    func aPageReadYesterdayReadsAgain(_ page: Page) async throws {
        let h = Harness()
        try await h.signIn(validFor: 7 * 24 * 60 * 60)
        let model = h.model()
        let answer = try Contract.data(page.fixture)
        await h.server.answerAPI { _ in (200, [:], answer) }
        let session = ProfileSession(username: "alex", region: "GB")

        await session.load(page.section, model: model, force: false)
        let first = await h.server.apiCalls.count
        // Later the same UTC day: the copy holds.
        h.clock.advance(by: 60 * 60)
        #expect(!session.isStale(page.section, model: model))
        await session.load(page.section, model: model, force: false)
        #expect(await h.server.apiCalls.count == first, "\(page): read again the same day")

        // Past UTC midnight (the clock starts at 12:00): a new day.
        h.clock.advance(by: 12 * 60 * 60)
        #expect(session.isStale(page.section, model: model))
        await session.load(page.section, model: model, force: false)
        #expect(await h.server.apiCalls.count == first + 1, "\(page): a day-old answer wasn't read again")
        #expect(!session.isStale(page.section, model: model))
    }
}
