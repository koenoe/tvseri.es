import XCTest

/// A series page links into Discover's landings from every stack, as the
/// web's does from every page: on Home's stack (not Discover's), a series'
/// genre in the hero opens that genre's landing, and Back returns to the
/// series. Shot into `SNAPSHOT_DIR` when the runner sets it.
final class SeriesLandingLinkTests: XCTestCase {
    override func setUp() {
        continueAfterFailure = false
    }

    @MainActor
    func testASeriesGenreOpensItsLandingFromHome() throws {
        let app = XCUIApplication()
        app.launchArguments = ["-TVSDemo", "signedOut"]
        app.launch()
        defer { app.terminate() }

        XCTAssertTrue(app.buttons["Home"].waitForExistence(timeout: 30), "no Home tab")
        // A Top Picks poster: the demo answers The Bear's page (Drama, Comedy).
        let tile = app.buttons["VisionQuest"]
        XCTAssertTrue(tile.scrollOnScreen(in: app), "the Top Picks poster never came into view")
        tile.tap()
        XCTAssertTrue(app.buttons["More actions for The Bear"].waitForExistence(timeout: 20), "the series page didn't open")

        let genre = app.buttons["Drama"].firstMatch
        XCTAssertTrue(genre.waitForExistence(timeout: 10), "the hero's genre isn't a link")
        shoot("series-landing-link-1-series", app)
        genre.tap()

        // The demo's genre landing (Crime for any slug): its hero line.
        let line = app.staticTexts["Detectives, gangsters, heists and the people who chase them."]
        XCTAssertTrue(line.waitForExistence(timeout: 20), "the genre's landing didn't open")
        shoot("series-landing-link-2-landing", app)

        // Off Discover's stack the end card reads Back and returns to the series.
        let end = app.buttons["back-to-discover"]
        for _ in 0..<10 where !end.isHittable { app.swipeUp() }
        XCTAssertEqual(end.label, "Back", "the end card should go back, not to Discover, off Discover's stack")
        end.tap()
        XCTAssertTrue(app.buttons["More actions for The Bear"].waitForExistence(timeout: 10), "the end card's Back didn't return to the series")

        // Again, and Back as the edge swipe: the series page again.
        genre.tap()
        XCTAssertTrue(line.waitForExistence(timeout: 20), "the genre's landing didn't open again")
        app.coordinate(withNormalizedOffset: CGVector(dx: 0.005, dy: 0.5))
            .press(forDuration: 0.05, thenDragTo: app.coordinate(withNormalizedOffset: CGVector(dx: 0.9, dy: 0.5)))
        XCTAssertTrue(app.buttons["More actions for The Bear"].waitForExistence(timeout: 10), "Back didn't return to the series")
    }

    private func shoot(_ name: String, _ app: XCUIApplication) {
        guard let folder = ProcessInfo.processInfo.environment["SNAPSHOT_DIR"] else { return }
        let url = URL(filePath: folder).appending(path: "\(name).png")
        try? FileManager.default.createDirectory(at: URL(filePath: folder), withIntermediateDirectories: true)
        try? app.screenshot().pngRepresentation.write(to: url)
    }
}
