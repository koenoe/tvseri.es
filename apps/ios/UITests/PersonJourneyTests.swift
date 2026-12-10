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
        // Debug's start opens the card; it once reopened as the series page
        // came back under the swipe and locked the stack (10 Dec).
        let (app, name) = openPersonFromCast()
        swipeBack(app)
        XCTAssertTrue(name.waitForNonExistence(timeout: 5), "the edge swipe didn't leave the person page")
        XCTAssertTrue(app.buttons["More actions for Tulsa King"].waitForExistence(timeout: 5), "the edge swipe didn't return to the series page")
    }

    /// The cast card opened by a tap on the page, not Debug's start.
    @MainActor
    func testTheEdgeSwipeLeavesAPersonOpenedFromATappedCastCard() {
        let app = XCUIApplication()
        app.launchArguments = ["-TVSDemo", "signedIn", "-TVSOpenSeries", "153312"]
        app.launch()
        let cast = app.buttons["All cast and crew, 399 people"].firstMatch
        XCTAssertTrue(cast.waitForExistence(timeout: 20), "no cast on the series page")
        cast.tap()
        let row = app.buttons["cast-person-16483"].firstMatch
        XCTAssertTrue(row.waitForExistence(timeout: 10), "the cast card never showed Sylvester Stallone")
        row.tap()
        let name = app.staticTexts["Bryan Cranston"].firstMatch
        XCTAssertTrue(name.waitForExistence(timeout: 10), "the person page didn't open")
        swipeBack(app)
        XCTAssertTrue(name.waitForNonExistence(timeout: 5), "the edge swipe didn't leave the person page")
    }

    /// A face's "Open person": a push with no overlay up.
    @MainActor
    func testTheEdgeSwipeLeavesAPersonOpenedFromAFacesMenu() {
        let app = XCUIApplication()
        app.launchArguments = ["-TVSDemo", "signedIn", "-TVSOpenSeries", "153312"]
        app.launch()
        let cast = app.buttons["All cast and crew, 399 people"].firstMatch
        XCTAssertTrue(cast.waitForExistence(timeout: 20), "no cast on the series page")
        // A press at a coordinate doesn't scroll, so bring the faces into the window first.
        let window = app.windows.firstMatch.frame
        for _ in 0..<4 where !window.contains(cast.frame) {
            app.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.7))
                .press(forDuration: 0.05, thenDragTo: app.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.45)))
        }
        cast.coordinate(withNormalizedOffset: CGVector(dx: 0.08, dy: 0.5)).press(forDuration: 1.2)
        let open = app.buttons["Open person"].firstMatch
        XCTAssertTrue(open.waitForExistence(timeout: 5), "no Open person in the face's menu")
        open.tap()
        let name = app.staticTexts["Bryan Cranston"].firstMatch
        XCTAssertTrue(name.waitForExistence(timeout: 10), "the person page didn't open")
        swipeBack(app)
        XCTAssertTrue(name.waitForNonExistence(timeout: 5), "the edge swipe didn't leave the person page")
    }

    /// Back as the edge swipe: the vertical bar's Back has no stable label.
    @MainActor
    private func swipeBack(_ app: XCUIApplication) {
        app.coordinate(withNormalizedOffset: CGVector(dx: 0.005, dy: 0.5))
            .press(forDuration: 0.05, thenDragTo: app.coordinate(withNormalizedOffset: CGVector(dx: 0.9, dy: 0.5)))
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
