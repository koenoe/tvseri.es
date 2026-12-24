import XCTest

/// A series page links into Discover's landings from every stack, as the
/// web's does from every page: on Home's stack (not Discover's), a series'
/// genre in the hero opens that genre's landing, and Back returns to the
/// series.
final class SeriesLandingLinkTests: XCTestCase {
    override func setUp() {
        continueAfterFailure = false
    }

    @MainActor
    func testASeriesGenreOpensItsLandingFromHome() throws {
        let app = launchDemo(.signedOut, tab: "Home")
        defer { app.terminate() }

        // A Top Picks poster: the demo answers The Bear's page (Drama, Comedy).
        let tile = app.buttons["VisionQuest"]
        XCTAssertTrue(tile.scrollOnScreen(in: app), "the Top Picks poster never came into view")
        tile.tap()
        XCTAssertTrue(app.buttons["More actions for The Bear"].waitForExistence(timeout: 20), "the series page didn't open")

        let genre = app.buttons["Drama"].firstMatch
        XCTAssertTrue(genre.waitForExistence(timeout: 10), "the hero's genre isn't a link")
        shoot("series-landing-link-1-series")
        genre.tap()

        // The demo's genre landing (Crime for any slug): its hero line.
        let line = app.staticTexts["Detectives, gangsters, heists and the people who chase them."]
        XCTAssertTrue(line.waitForExistence(timeout: 20), "the genre's landing didn't open")
        shoot("series-landing-link-2-landing")

        // Back as the edge swipe (the end card has no Back, audit LA6): the
        // series page again.
        swipeBack(app)
        XCTAssertTrue(app.buttons["More actions for The Bear"].waitForExistence(timeout: 10), "Back didn't return to the series")
    }
}
