import XCTest

/// Discover's journey on the demo stack: the tab, down the page to its
/// Network section, a network to its landing, and a poster there to its
/// series; then Back to Discover from the landing's end. Closed and open
/// wide.
final class DiscoverJourneyTests: XCTestCase {
    override func setUp() {
        continueAfterFailure = false
    }

    @MainActor
    func testClosedDiscoverToALandingToASeries() throws {
        try journey("closed", wide: false)
    }

    /// Skipped where the simulator keeps the window upright on its side.
    @MainActor
    func testOpenWideDiscoverToALandingToASeries() throws {
        try journey("wide", wide: true)
    }

    @MainActor
    private func journey(_ pose: String, wide: Bool) throws {
        XCUIDevice.shared.orientation = .portrait
        let app = launchDemo(.signedOut)
        defer { app.terminate() }
        if wide { try turnWide(app) }

        let tab = app.buttons["Discover"]
        XCTAssertTrue(tab.waitForExistence(timeout: 30), "\(pose): no Discover tab")
        tab.tap()

        // Down the one page to the Network section's HBO.
        let first = app.staticTexts["Duration"].firstMatch
        XCTAssertTrue(first.waitForExistence(timeout: 20), "\(pose): Discover's first section never showed")
        let tile = app.buttons["HBO"].firstMatch
        for _ in 0..<12 where !tile.isHittable { app.swipeUp() }
        shoot("discover-journey-\(pose)-1-hub")
        XCTAssertTrue(tile.isHittable, "\(pose): the Network section's HBO never showed")
        tile.tap()

        // HBO's landing: a poster in its first row opens the series.
        XCTAssertTrue(app.staticTexts["The best of HBO"].waitForExistence(timeout: 20), "\(pose): HBO's landing didn't open")
        shoot("discover-journey-\(pose)-2-landing")
        let poster = app.buttons["The Sopranos"].firstMatch
        XCTAssertTrue(poster.waitForExistence(timeout: 10), "\(pose): no poster on the landing")
        poster.tap()
        let series = app.buttons.matching(NSPredicate(format: "label BEGINSWITH %@", "More actions for")).firstMatch
        XCTAssertTrue(series.waitForExistence(timeout: 20), "\(pose): the series page didn't open")
        shoot("discover-journey-\(pose)-3-series")

        // Back to the landing, then back to Discover: Back is the bar's
        // only (the end card has none, audit LA6).
        swipeBack(app)
        XCTAssertTrue(app.staticTexts["The best of HBO"].waitForExistence(timeout: 10))
        swipeBack(app)
        XCTAssertTrue(tile.waitForExistence(timeout: 10), "\(pose): Back didn't return to Discover")
    }
}
