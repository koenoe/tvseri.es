import XCTest

/// Discover's journey on the demo stack: the tab, down the page to its
/// Network section, a network to its landing, and a poster there to its
/// series; then Back to Discover from the landing's end. Closed and open
/// wide. Each step is shot into `SNAPSHOT_DIR` when the runner sets it.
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
        defer { XCUIDevice.shared.orientation = .portrait }
        XCUIDevice.shared.orientation = .portrait
        let app = XCUIApplication()
        app.launchArguments = ["-TVSDemo", "signedOut"]
        app.launch()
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
        shoot("discover-journey-\(pose)-1-hub", app)
        XCTAssertTrue(tile.isHittable, "\(pose): the Network section's HBO never showed")
        tile.tap()

        // HBO's landing: a poster in its first row opens the series.
        XCTAssertTrue(app.staticTexts["The best of HBO"].waitForExistence(timeout: 20), "\(pose): HBO's landing didn't open")
        shoot("discover-journey-\(pose)-2-landing", app)
        let poster = app.buttons["The Sopranos"].firstMatch
        XCTAssertTrue(poster.waitForExistence(timeout: 10), "\(pose): no poster on the landing")
        poster.tap()
        let series = app.buttons.matching(NSPredicate(format: "label BEGINSWITH %@", "More actions for")).firstMatch
        XCTAssertTrue(series.waitForExistence(timeout: 20), "\(pose): the series page didn't open")
        shoot("discover-journey-\(pose)-3-series", app)

        // Back to the landing, then back to Discover: Back is the bar's
        // only (the end card has none, audit LA6). Back as the edge swipe:
        // the vertical bar's Back has no stable label.
        let back = {
            app.coordinate(withNormalizedOffset: CGVector(dx: 0.005, dy: 0.5))
                .press(forDuration: 0.05, thenDragTo: app.coordinate(withNormalizedOffset: CGVector(dx: 0.9, dy: 0.5)))
        }
        back()
        XCTAssertTrue(app.staticTexts["The best of HBO"].waitForExistence(timeout: 10))
        back()
        XCTAssertTrue(tile.waitForExistence(timeout: 10), "\(pose): Back didn't return to Discover")
    }

    @MainActor
    private func shoot(_ name: String, _ app: XCUIApplication) {
        guard let folder = ProcessInfo.processInfo.environment["SNAPSHOT_DIR"] else { return }
        let url = URL(filePath: folder).appending(path: "\(name).png")
        try? FileManager.default.createDirectory(at: URL(filePath: folder), withIntermediateDirectories: true)
        try? app.screenshot().pngRepresentation.write(to: url)
    }
}
