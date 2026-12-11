@testable import Core
import Foundation
import Testing

/// The Library pages' selections: the Calendar's month and day (the toolbar's
/// ‹ › and Today, a picked day, the closed week strip) and History's Came from.
@MainActor
struct LibraryPagesSelectionTests {
    /// The owner fixture: today is 2026-11-12, dated days in Nov, Dec and Jan.
    private func calendarSession() throws -> ProfileSession {
        let calendar = try JSONDecoder().decode(
            ProfileCalendar.self,
            from: Contract.data("app/profile-calendar/owner.json")
        )
        let session = ProfileSession(username: "alex", region: "GB")
        session.applyCalendar(calendar)
        return session
    }

    // MARK: - Calendar

    @Test func theCalendarOpensOnTodayInTodaysMonth() throws {
        let session = try calendarSession()
        session.openCalendarDayIfNone()
        #expect(session.selectedCalendarMonth == "2026-11")
        #expect(session.selectedCalendarDay == "2026-11-12")
    }

    @Test func steppingAMonthOpensItsFirstDatedDay() throws {
        let session = try calendarSession()
        session.stepCalendarMonth(by: 1)
        #expect(session.selectedCalendarMonth == "2026-12")
        #expect(session.selectedCalendarDay == "2026-12-02")
        session.stepCalendarMonth(by: 1)
        #expect(session.selectedCalendarMonth == "2027-01")
        #expect(session.selectedCalendarDay == "2027-01-10")
    }

    @Test func aMonthWithNothingDatedOpensNoDay() throws {
        let session = try calendarSession()
        session.showCalendarMonth("2027-03")
        #expect(session.selectedCalendarMonth == "2027-03")
        #expect(session.selectedCalendarDay == nil)
    }

    @Test func steppingBackIntoTodaysMonthOpensToday() throws {
        let session = try calendarSession()
        session.stepCalendarMonth(by: 2)
        session.stepCalendarMonth(by: -2)
        #expect(session.selectedCalendarMonth == "2026-11")
        #expect(session.selectedCalendarDay == "2026-11-12")
    }

    @Test func theStepsStopAtTheWindowsEnds() throws {
        let session = try calendarSession()
        #expect(!session.canStepCalendarMonth(by: -1))
        session.stepCalendarMonth(by: -1)
        #expect(session.selectedCalendarMonth == "2026-11")
        session.showCalendarMonth("2027-10")
        #expect(!session.canStepCalendarMonth(by: 1))
        session.stepCalendarMonth(by: 1)
        #expect(session.selectedCalendarMonth == "2027-10")
        #expect(session.canStepCalendarMonth(by: -1))
    }

    @Test func pickingADayMovesTheMonthToIt() throws {
        let session = try calendarSession()
        session.selectCalendarDay("2027-01-18")
        #expect(session.selectedCalendarMonth == "2027-01")
        #expect(session.selectedCalendarDay == "2027-01-18")
    }

    @Test func todayGoesBackToTodayFromAnyMonth() throws {
        let session = try calendarSession()
        session.selectCalendarDay("2027-01-18")
        session.showCalendarToday()
        #expect(session.selectedCalendarMonth == "2026-11")
        #expect(session.selectedCalendarDay == "2026-11-12")
    }

    /// Today and a day's tap ask the closed page to bring the picked day's
    /// list into view; stepping the month never does.
    @Test func todayAndADayTapRevealTheDayButAMonthStepDoesNot() throws {
        let session = try calendarSession()
        session.stepCalendarMonth(by: 1)
        session.showCalendarMonth("2027-01")
        #expect(session.calendarDayReveals == 0)
        session.revealCalendarDay("2027-01-18")
        #expect(session.selectedCalendarDay == "2027-01-18")
        #expect(session.calendarDayReveals == 1)
        session.showCalendarToday()
        #expect(session.calendarDayReveals == 2)
    }

    /// The toolbar's Today is off where it would change nothing: on today's
    /// month, with today picked where a day shows under the month.
    @Test func todayIsOffOnlyWhereItWouldChangeNothing() throws {
        let session = try calendarSession()
        session.openCalendarDayIfNone()
        #expect(!session.canShowCalendarToday(pickedDayShows: true))
        #expect(!session.canShowCalendarToday(pickedDayShows: false))

        // Another day in today's month: the strip's Today brings today back;
        // the desktop month has no picked day to bring back.
        session.selectCalendarDay("2026-11-20")
        #expect(session.canShowCalendarToday(pickedDayShows: true))
        #expect(!session.canShowCalendarToday(pickedDayShows: false))

        session.stepCalendarMonth(by: 1)
        #expect(session.canShowCalendarToday(pickedDayShows: true))
        #expect(session.canShowCalendarToday(pickedDayShows: false))
    }

    @Test func todayIsOffBeforeTheAnswer() {
        let session = ProfileSession(username: "alex", region: "GB")
        #expect(!session.canShowCalendarToday(pickedDayShows: true))
        #expect(!session.canStepCalendarMonth(by: 1))
    }

    /// The month card rolls the way the month went, whatever moved it.
    @Test func theMonthStepFollowsTheMonthsDirection() throws {
        let session = try calendarSession()
        #expect(session.calendarMonthStep == 0)
        session.stepCalendarMonth(by: 1)
        #expect(session.calendarMonthStep == 1)
        session.showCalendarToday()
        #expect(session.calendarMonthStep == -1)
        session.selectCalendarDay("2027-01-18")
        #expect(session.calendarMonthStep == 1)
        // A day in the same month keeps the last way.
        session.selectCalendarDay("2027-01-20")
        #expect(session.calendarMonthStep == 1)
    }

    @Test func theWeekStripIsTheSelectedDaysMondayToSunday() {
        // 2026-11-12 is a Thursday.
        #expect(ProfileSession.calendarWeek(containing: "2026-11-12") == [
            "2026-11-09", "2026-11-10", "2026-11-11", "2026-11-12",
            "2026-11-13", "2026-11-14", "2026-11-15",
        ])
        // A week across a month and a year.
        #expect(ProfileSession.calendarWeek(containing: "2027-01-01") == [
            "2026-12-28", "2026-12-29", "2026-12-30", "2026-12-31",
            "2027-01-01", "2027-01-02", "2027-01-03",
        ])
    }

    // MARK: - History's Came from

    @Test func cameFromOffersEverythingThenEachSourceWithItsCountCSVIncluded() throws {
        let history = try JSONDecoder().decode(
            ProfileHistory.self,
            from: Contract.data("app/profile-history/owner.json")
        )
        let cameFrom = try #require(history.cameFrom)
        let choices = cameFrom.choices
        #expect(choices.map(\.source) == [nil, .netflixSync, .plex, .csv, .here])
        #expect(choices.map(\.count) == [129, 39, 2, 1, 12])
        #expect(choices.first?.label == "Everything")
        #expect(choices.filter(\.isActive).map(\.source) == [nil])
    }

    @Test func cameFromMarksThePickedSourceActive() throws {
        var cameFrom = try #require(try JSONDecoder().decode(
            ProfileHistory.self,
            from: Contract.data("app/profile-history/owner.json")
        ).cameFrom)
        cameFrom.active = .plex
        #expect(cameFrom.choices.filter(\.isActive).map(\.source) == [.plex])
    }

    // MARK: - History's Came from and Jump: what each pick reads

    /// Answers every History read with the owner fixture.
    private func historyHarness() async throws -> (Harness, AppModel) {
        let h = Harness()
        try await h.signIn()
        let model = h.model()
        let answer = try Contract.data("app/profile-history/owner.json")
        await h.server.answerAPI { request in
            guard request.url?.path() == "/api/app/u/alex/history" else { return (404, [:], Data()) }
            return (200, [:], answer)
        }
        return (h, model)
    }

    private func lastHistoryQuery(_ h: Harness) async -> String? {
        await h.server.requests.last { $0.url?.path() == "/api/app/u/alex/history" }?.url?.query()
    }

    @Test func pickingASourceReadsItsDiaryAndEverythingReadsAllAgain() async throws {
        let (h, model) = try await historyHarness()
        let session = ProfileSession(username: "alex", region: "GB")
        await session.loadHistory(model: model)

        await session.showHistory(from: .plex, model: model)
        #expect(session.historyFrom == .plex)
        #expect(await lastHistoryQuery(h)?.contains("from=plex") == true)

        // A CSV import is a source like any other: picked by its id.
        await session.showHistory(from: .csv, model: model)
        #expect(session.historyFrom == .csv)
        #expect(await lastHistoryQuery(h)?.contains("from=csv") == true)

        await session.showHistory(from: nil, model: model)
        #expect(session.historyFrom == nil)
        #expect(await lastHistoryQuery(h)?.contains("from=") == false)
    }

    @Test func jumpingReadsFromThatMonthAndKeepsTheSourcePicked() async throws {
        let (h, model) = try await historyHarness()
        let session = ProfileSession(username: "alex", region: "GB")
        await session.showHistory(from: .netflixSync, model: model)

        await session.jumpHistory(to: "2026-03", model: model)
        #expect(session.historyMonth == "2026-03")
        let jumped = try #require(await lastHistoryQuery(h))
        #expect(jumped.contains("month=2026-03"))
        #expect(jumped.contains("from=netflix-sync"))

        await session.jumpHistory(to: nil, model: model)
        #expect(session.historyMonth == nil)
        #expect(await lastHistoryQuery(h)?.contains("month=") == false)
    }

    // MARK: - History's month index

    @Test func theIndexMarksTheNewestMonthUntilAnotherIsPicked() async throws {
        let (h, model) = try await historyHarness()
        let session = ProfileSession(username: "alex", region: "GB")
        await session.loadHistory(model: model)
        #expect(session.historyIndexMonth == "2026-11")

        await session.pickHistoryMonth("2026-08", model: model)
        #expect(session.historyIndexMonth == "2026-08")
        #expect(await lastHistoryQuery(h)?.contains("month=2026-08") == true)

        // The newest reads from the top, not "from November back".
        await session.pickHistoryMonth("2026-11", model: model)
        #expect(session.historyMonth == nil)
        #expect(session.historyIndexMonth == "2026-11")
        #expect(await lastHistoryQuery(h)?.contains("month=") == false)
    }

    @Test func aMonthUnderItsYearDropsTheYear() throws {
        let history = try JSONDecoder().decode(
            ProfileHistory.self,
            from: Contract.data("app/profile-history/owner.json")
        )
        let year = try #require(history.jump.years.first)
        let month = try #require(year.months.first)
        #expect(month.label == "November 2026")
        #expect(year.name(of: month) == "November")
    }
}
