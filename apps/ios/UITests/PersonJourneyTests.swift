import XCTest

/// A person from a series' cast (PERSON-10DEC, decision 6): the cast & crew
/// sheet closes, the person's page is pushed on the series' stack, and Back
/// returns to the series page, by the bar's Back and by the edge swipe. The
/// demo stack answers every person with Bryan Cranston's page (the contract
/// fixture).
final class PersonJourneyTests: XCTestCase {
    override func setUp() {
        continueAfterFailure = false
    }

    @MainActor
    func testACastRowOpensThePersonAndBackReturnsToTheSeries() {
        let (app, name) = openPersonFromCast()
        app.buttons["BackButton"].firstMatch.tap()
        XCTAssertTrue(name.waitForNonExistence(timeout: 5), "Back didn't leave the person page")
        XCTAssertTrue(app.buttons["More actions for Tulsa King"].waitForExistence(timeout: 5), "Back didn't return to the series page")
    }

    @MainActor
    func testTheEdgeSwipeLeavesAPersonOpenedFromTheCast() {
        // Known bug (10 Dec): after a push from the closed cast card the edge
        // swipe doesn't pop; the bar's Back does. Suspect the series page's
        // NavigationPopLock, which disables the shared stack's pop gestures
        // while its card is up and can do so again from the hidden page.
        // Strict: this fails once the swipe works, so the mark comes off.
        XCTExpectFailure("the edge swipe after a push from the cast card", strict: true)
        let (app, name) = openPersonFromCast()
        app.coordinate(withNormalizedOffset: CGVector(dx: 0.005, dy: 0.5))
            .press(forDuration: 0.05, thenDragTo: app.coordinate(withNormalizedOffset: CGVector(dx: 0.9, dy: 0.5)))
        XCTAssertTrue(name.waitForNonExistence(timeout: 5), "the edge swipe didn't leave the person page")
        XCTAssertTrue(app.buttons["More actions for Tulsa King"].waitForExistence(timeout: 5), "the edge swipe didn't return to the series page")
    }

    @MainActor
    private func openPersonFromCast() -> (XCUIApplication, XCUIElement) {
        let app = XCUIApplication()
        app.launchArguments = ["-TVSDemo", "signedIn", "-TVSOpenSeries", "153312", "-TVSOpenSheet", "credits"]
        app.launch()

        // Sylvester Stallone's row in the sheet, not his face on the page.
        let row = app.buttons["cast-person-16483"].firstMatch
        XCTAssertTrue(row.waitForExistence(timeout: 20), "the cast sheet never showed Sylvester Stallone")
        row.tap()

        XCTAssertTrue(row.waitForNonExistence(timeout: 5), "the cast sheet stayed up over the person")
        let name = app.staticTexts["Bryan Cranston"].firstMatch
        XCTAssertTrue(name.waitForExistence(timeout: 10), "the person page didn't open")
        XCTAssertTrue(app.buttons["BackButton"].firstMatch.waitForExistence(timeout: 5), "no Back on the person page")
        return (app, name)
    }
}
