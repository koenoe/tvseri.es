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
    func testAPosterInARowOpensItsSeriesInTheWidePose() {
        let app = XCUIApplication()
        app.launchArguments = ["-TVSDemo", "signedOut"]
        app.launch()
        XCUIDevice.shared.orientation = .landscapeLeft
        XCTAssertTrue(app.buttons["Home"].waitForExistence(timeout: 10))
        let tile = app.buttons["VisionQuest"]
        for _ in 0..<5 where !tile.isHittable {
            app.swipeUp()
        }
        XCTAssertTrue(tile.isHittable, "the Top Picks poster never came into view")

        tile.tap()

        XCTAssertTrue(app.buttons["More actions for The Bear"].waitForExistence(timeout: 3), "the series page didn't appear: the push hangs")
    }
}
