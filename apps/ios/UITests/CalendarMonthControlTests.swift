import XCTest

/// The Calendar's month controls do what they show (owner on the Duo, 10 Dec:
/// a ⌄ beside the month that did nothing, and month controls in three
/// places open wide).
final class CalendarMonthControlTests: XCTestCase {
    override func setUp() {
        continueAfterFailure = false
    }

    /// Closed, the week strip's month name is the grid's one trigger, and
    /// Today ‹ › show once, in the bar (owner, 10 Dec: native toolbar items).
    @MainActor
    func testClosedTheMonthNameOpensTheMonths() {
        let app = openCalendar()
        let months = app.otherElements["calendar-months"]
        XCTAssertFalse(months.exists, "the months are out before anything opened them")

        let name = app.buttons["December 2026"]
        XCTAssertTrue(name.waitForExistence(timeout: 10), "the week strip has no month name to open the months")
        // One trigger for the grid, and Today ‹ › once, in the bar.
        XCTAssertFalse(app.buttons["Months"].exists, "a second trigger for the grid in the bar")
        for control in ["Today", "Previous month", "Next month"] {
            // Once: the bar's (the Duo's bar isn't a navigation bar to XCUI;
            // AppTests' LibraryCalendarToolbarTests checks the bar holds it).
            XCTAssertEqual(app.buttons.matching(NSPredicate(format: "label == %@", control)).count, 1, "\(control) isn't there once")
        }
        name.tap()

        XCTAssertTrue(months.waitForExistence(timeout: 3), "the month name's ⌄ opened nothing")
    }

    /// Open wide, the bar's ‹ › are the one place to step the month (the
    /// panel beside the page lists the months), and its › does.
    @MainActor
    func testOpenWideTheMonthChangesInOnePlace() throws {
        let app = XCUIApplication()
        app.launchArguments = ["-TVSDemo", "signedIn"]
        app.launch()
        try turnWide(app)
        openCalendar(in: app)

        XCTAssertTrue(app.otherElements["calendar-months"].waitForExistence(timeout: 10), "open wide the sidebar has no month")
        XCTAssertFalse(app.buttons["December 2026"].exists, "the page still draws a week strip beside the sidebar's month")
        let previous = app.buttons.matching(NSPredicate(format: "label == 'Previous month'"))
        XCTAssertEqual(previous.count, 1, "the month changes in \(previous.count) places")
        XCTAssertEqual(app.buttons.matching(NSPredicate(format: "label == 'Next month'")).count, 1)

        app.buttons["Next month"].tap()

        let january = app.staticTexts.matching(NSPredicate(format: "label BEGINSWITH 'January 2027'")).firstMatch
        XCTAssertTrue(january.waitForExistence(timeout: 3), "› didn't move the month on")

        // The panel's months: a month with dates opens it in the page.
        let december = app.buttons.matching(NSPredicate(format: "label BEGINSWITH 'December'")).firstMatch
        XCTAssertTrue(december.waitForExistence(timeout: 3), "the panel lists no months with dates")
        december.tap()
        let decemberHeading = app.staticTexts.matching(NSPredicate(format: "label BEGINSWITH 'December 2026'")).firstMatch
        XCTAssertTrue(decemberHeading.waitForExistence(timeout: 3), "picking December in the panel didn't show it")

        // Its No date yet takes the page to that section.
        let noDate = app.buttons.matching(NSPredicate(format: "label BEGINSWITH 'No date yet'")).firstMatch
        XCTAssertTrue(noDate.waitForExistence(timeout: 3))
        noDate.tap()
        let section = app.staticTexts.matching(NSPredicate(format: "label BEGINSWITH 'No date yet'")).firstMatch
        let window = app.windows.firstMatch.frame
        let inView = NSPredicate { _, _ in section.exists && section.frame.minY >= window.minY && section.frame.maxY <= window.maxY }
        expectation(for: inView, evaluatedWith: nil)
        waitForExpectations(timeout: 3)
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
        let row = app.buttons.matching(NSPredicate(format: "label BEGINSWITH 'Calendar'")).firstMatch
        XCTAssertTrue(row.waitForExistence(timeout: 10), "the Library has no Calendar row")
        row.tap()
        return app
    }
}
