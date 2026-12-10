import XCTest

/// A person from a series' cast (PERSON-10DEC, decision 6): the cast & crew
/// sheet closes, the person's page is pushed on the series' stack, and Back
/// returns to the series page. The demo stack answers every person with
/// Bryan Cranston's page (the contract fixture).
final class PersonJourneyTests: XCTestCase {
    override func setUp() {
        continueAfterFailure = false
    }

    @MainActor
    func testACastRowOpensThePersonAndBackReturnsToTheSeries() {
        let app = XCUIApplication()
        app.launchArguments = ["-TVSDemo", "signedIn", "-TVSOpenSeries", "153312", "-TVSOpenSheet", "credits"]
        app.launch()

        let row = app.buttons.matching(NSPredicate(format: "label BEGINSWITH 'Sylvester Stallone'")).firstMatch
        XCTAssertTrue(row.waitForExistence(timeout: 20), "the cast sheet never showed Sylvester Stallone")
        row.tap()

        XCTAssertTrue(row.waitForNonExistence(timeout: 5), "the cast sheet stayed up over the person")
        let name = app.staticTexts["Bryan Cranston"].firstMatch
        XCTAssertTrue(name.waitForExistence(timeout: 10), "the person page didn't open")

        let back = app.navigationBars.buttons.firstMatch
        XCTAssertTrue(back.waitForExistence(timeout: 5), "no Back on the person page")
        back.tap()
        XCTAssertTrue(name.waitForNonExistence(timeout: 5), "Back didn't leave the person page")
        XCTAssertTrue(app.buttons["More actions for Tulsa King"].waitForExistence(timeout: 5), "Back didn't return to the series page")
    }
}
