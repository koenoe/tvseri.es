import XCTest

/// The Calendar's month controls do what they show (owner on the Duo, 10 Dec:
/// a ⌄ beside the month that did nothing, and month controls in three
/// places open wide). Since 11 Dec (ACTION-AUDIT LB36 and LB38) the bar holds
/// ‹ › and Filter, which opens the months with Today first (owner, 11 Dec).
final class CalendarMonthControlTests: XCTestCase {
    override func setUp() {
        continueAfterFailure = false
    }

    /// Closed, Filter is the months sheet's one trigger, and ‹ › show once,
    /// in the bar; the month's name is a heading, not a button.
    @MainActor
    func testClosedFilterOpensTheMonths() {
        let app = openCalendar()
        let months = Self.months(in: app)
        XCTAssertFalse(months.exists, "the months are out before anything opened them")

        let filter = app.buttons["Filter"]
        XCTAssertTrue(filter.waitForExistence(timeout: 10), "the Calendar has no Filter")
        XCTAssertFalse(app.buttons["December 2026"].exists, "the month's name is still a trigger")
        for control in ["Previous month", "Next month", "Filter"] {
            // Once: the bar's (the Duo's bar isn't a navigation bar to XCUI;
            // AppTests' LibraryCalendarToolbarTests checks the bar holds it).
            XCTAssertEqual(app.buttons.matching(NSPredicate(format: "label == %@", control)).count, 1, "\(control) isn't there once")
        }
        filter.tap()

        XCTAssertTrue(months.waitForExistence(timeout: 3), "Filter opened nothing")
    }

    /// Closed, the picked day's list sits under the month, below the
    /// screen: a tap on a day, and Today, bring the list up under the bar
    /// (owner on the Duo, 11 Dec: a tap seemed to do nothing).
    @MainActor
    func testClosedADayTapBringsItsListIntoView() {
        let app = openCalendar()
        let heading = app.staticTexts["calendar-day-heading"]
        XCTAssertTrue(heading.waitForExistence(timeout: 10), "the Calendar has no picked day")
        let window = app.windows.firstMatch.frame
        XCTAssertGreaterThan(heading.frame.minY, window.midY, "the day's list was already up")

        let day = app.buttons.matching(NSPredicate(format: "label BEGINSWITH '2026-12-14'")).firstMatch
        XCTAssertTrue(day.waitForExistence(timeout: 3), "the month has no December 14")
        day.tap()
        let up = NSPredicate { _, _ in heading.frame.minY >= window.minY && heading.frame.minY < window.midY }
        expectation(for: up, evaluatedWith: nil)
        waitForExpectations(timeout: 3)

        // Back to the month, then Today: the same.
        app.swipeDown(velocity: .fast)
        app.swipeDown(velocity: .fast)
        let down = NSPredicate { _, _ in heading.frame.minY > window.midY }
        expectation(for: down, evaluatedWith: nil)
        waitForExpectations(timeout: 3)
        // Today is the months sheet's first row.
        app.buttons["Filter"].tap()
        let today = app.buttons["Today"]
        XCTAssertTrue(today.waitForExistence(timeout: 3), "the months sheet has no Today")
        today.tap()
        expectation(for: up, evaluatedWith: nil)
        waitForExpectations(timeout: 3)
    }

    /// Open wide, the bar's ‹ › are the one place to step the month, and
    /// its › does; Filter opens the same months sheet as closed.
    @MainActor
    func testOpenWideTheMonthChangesInOnePlace() throws {
        let app = XCUIApplication()
        app.launchArguments = ["-TVSDemo", "signedIn"]
        app.launch()
        try turnWide(app)
        openCalendar(in: app)

        XCTAssertTrue(app.buttons["Filter"].waitForExistence(timeout: 10), "open wide the Calendar has no Filter")
        XCTAssertFalse(Self.months(in: app).exists, "the months are out before anything opened them")
        let previous = app.buttons.matching(NSPredicate(format: "label == 'Previous month'"))
        XCTAssertEqual(previous.count, 1, "the month changes in \(previous.count) places")
        XCTAssertEqual(app.buttons.matching(NSPredicate(format: "label == 'Next month'")).count, 1)

        app.buttons["Next month"].tap()

        let january = app.staticTexts.matching(NSPredicate(format: "label BEGINSWITH 'January 2027'")).firstMatch
        XCTAssertTrue(january.waitForExistence(timeout: 3), "› didn't move the month on")

        // The sheet's months: a month with dates opens it in the page.
        app.buttons["Filter"].tap()
        XCTAssertTrue(Self.months(in: app).waitForExistence(timeout: 3), "Filter opened nothing")
        let december = Self.months(in: app).buttons.matching(NSPredicate(format: "label BEGINSWITH 'December'")).firstMatch
        XCTAssertTrue(december.waitForExistence(timeout: 3), "the sheet lists no months with dates")
        december.tap()
        let decemberHeading = app.staticTexts.matching(NSPredicate(format: "label BEGINSWITH 'December 2026'")).firstMatch
        XCTAssertTrue(decemberHeading.waitForExistence(timeout: 3), "picking December in the sheet didn't show it")

        // Its No date yet takes the page to that section.
        app.buttons["Filter"].tap()
        let noDate = Self.months(in: app).buttons.matching(NSPredicate(format: "label BEGINSWITH 'No date yet'")).firstMatch
        XCTAssertTrue(noDate.waitForExistence(timeout: 3))
        noDate.tap()
        let section = app.staticTexts.matching(NSPredicate(format: "label BEGINSWITH 'No date yet'")).firstMatch
        let window = app.windows.firstMatch.frame
        let inView = NSPredicate { _, _ in section.exists && section.frame.minY >= window.minY && section.frame.maxY <= window.maxY }
        expectation(for: inView, evaluatedWith: nil)
        waitForExpectations(timeout: 3)
    }

    /// The months sheet, whatever XCUI calls its container: the closed
    /// card is modal, so it reads as an Alert there, not an Other.
    @MainActor
    private static func months(in app: XCUIApplication) -> XCUIElement {
        app.descendants(matching: .any)["calendar-months"].firstMatch
    }

    /// A day's ticket opens its series (owner on the Duo, 10 Dec: they did
    /// nothing). The day's card is drawn outside the stack, so the ticket
    /// pushes through the stack's one push (`DiscoverNavigator.open`), and
    /// Back returns to the Calendar.
    @MainActor
    func testADaysTicketOpensItsSeries() {
        let app = openCalendar()
        let day = app.buttons.matching(NSPredicate(format: "label MATCHES %@", "[0-9]{4}-[0-9]{2}-[0-9]{2}, .+")).firstMatch
        XCTAssertTrue(day.waitForExistence(timeout: 10), "no day with episodes in the month")
        day.tap()
        let ticket = app.buttons.matching(identifier: "schedule-ticket").firstMatch
        XCTAssertTrue(ticket.waitForExistence(timeout: 5), "the day opened no tickets")
        ticket.tap()
        let series = app.buttons.matching(NSPredicate(format: "label BEGINSWITH 'More actions for'")).firstMatch
        XCTAssertTrue(series.waitForExistence(timeout: 10), "the ticket opened nothing")
        let back = app.buttons["BackButton"].firstMatch
        XCTAssertTrue(back.waitForExistence(timeout: 5), "no Back on the series")
        back.tap()
        let title = app.staticTexts.matching(identifier: "library-page-title").matching(NSPredicate(format: "label == 'Calendar'")).firstMatch
        XCTAssertTrue(title.waitForExistence(timeout: 5), "Back didn't return to the Calendar")
    }

    @MainActor
    @discardableResult
    private func openCalendar(in launched: XCUIApplication? = nil) -> XCUIApplication {
        let app = launched ?? {
            let app = XCUIApplication()
            app.launchArguments = ["-TVSDemo", "signedIn"]
            app.launch()
            return app
        }()
        let library = app.buttons["Library"]
        XCTAssertTrue(library.waitForExistence(timeout: 10))
        library.tap()
        app.openLibraryRow("Calendar")
        return app
    }
}
