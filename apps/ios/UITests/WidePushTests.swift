import XCTest

/// P0 (6 Dec): open wide, tapping a poster in a Home row froze the app. The
/// closed display turned on its side lays out in the wide pose (wider than
/// tall), so it takes the same path: tap a Top Picks poster and the series
/// page must be up within 3 s.
final class WidePushTests: XCTestCase {
    override func setUp() {
        continueAfterFailure = false
    }

    @MainActor
    func testAPosterInARowOpensItsSeriesInTheWidePose() throws {
        let app = XCUIApplication()
        app.launchArguments = ["-TVSDemo", "signedOut"]
        app.launch()
        try turnWide(app)
        XCTAssertTrue(app.buttons["Home"].waitForExistence(timeout: 10))
        let tile = app.buttons["VisionQuest"]
        XCTAssertTrue(tile.scrollOnScreen(in: app), "the Top Picks poster never came into view: \(tile.placement(in: app))")

        tile.tap()

        XCTAssertTrue(app.buttons["More actions for The Bear"].waitForExistence(timeout: 3), "the series page didn't appear: the push hangs")
    }

    /// Open wide a series opened from your Library takes the full width, as
    /// from Home (owner, 11 Dec), and Back brings the Library back with its
    /// sidebar beside the same page.
    @MainActor
    func testASeriesFromTheLibraryOpensFullWidthAndBackRestoresIt() throws {
        let app = XCUIApplication()
        app.launchArguments = ["-TVSDemo", "signedIn"]
        app.launch()
        try turnWide(app)
        XCTAssertTrue(app.buttons["Library"].waitForExistence(timeout: 10))
        app.buttons["Library"].tap()
        app.openLibraryRow("Watching")
        let identity = app.buttons["library-landing"].firstMatch
        XCTAssertTrue(identity.waitForExistence(timeout: 10) && identity.isHittable, "no sidebar beside Watching")
        let opened = app.openFirstLibraryTile()
        XCTAssertNotNil(opened, "no series on Watching")
        // Demo answers every series but Tulsa King with The Bear's page.
        let page = opened == "Tulsa King" ? "Tulsa King" : "The Bear"

        let more = app.buttons["More actions for \(page)"]
        XCTAssertTrue(more.waitForExistence(timeout: 5), "the series page didn't open")
        XCTAssertFalse(identity.isHittable, "the sidebar stayed beside the series")
        XCTAssertFalse(app.buttons["library-settings"].firstMatch.isHittable, "the Library's Settings on the series page")

        app.buttons["BackButton"].firstMatch.tap()
        XCTAssertTrue(identity.waitForExistence(timeout: 5), "Back didn't bring the sidebar back")
        sleep(1)
        XCTAssertTrue(identity.isHittable, "the sidebar didn't come back beside Watching")
        XCTAssertTrue(app.staticTexts.matching(identifier: "library-page-title").matching(NSPredicate(format: "label == 'Watching'")).firstMatch.exists, "Back didn't return to Watching")
    }
}
