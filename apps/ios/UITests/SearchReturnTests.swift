import XCTest

/// Search's Back return (DESIGN.md, Search): a typed search's result opens in
/// the current tab and Back brings Search back with the query. 9 Dec: tapping
/// Home on that series page popped Home to root, which read as Back, so the
/// Search overlay came back over Home.
final class SearchReturnTests: XCTestCase {
    override func setUp() {
        continueAfterFailure = false
    }

    @MainActor
    private func openAResultFromSearch() -> XCUIApplication {
        let app = XCUIApplication()
        app.launchArguments = ["-TVSDemo", "signedOut"]
        app.launch()
        XCTAssertTrue(app.buttons["Home"].waitForExistence(timeout: 10))

        // The tab bar's circle, not ShellView's invisible ⌘K / ⌘F buttons of
        // the same name (a one-line label, about 53 × 20, not hittable).
        let circle = app.buttons.matching(identifier: "Search").allElementsBoundByIndex.first { $0.frame.height >= 40 }
        XCTAssertNotNil(circle, "no Search circle in the tab bar")
        circle?.tap()
        let field = app.textFields["Search series and people"]
        XCTAssertTrue(field.waitForExistence(timeout: 5), "Search didn't open")
        field.typeText("bear")

        let result = app.buttons.matching(NSPredicate(format: "label BEGINSWITH 'The Bear'")).firstMatch
        XCTAssertTrue(result.waitForExistence(timeout: 5), "no result for bear")
        result.tap()

        XCTAssertTrue(app.buttons["More actions for The Bear"].waitForExistence(timeout: 10), "the series page didn't open")
        XCTAssertFalse(field.exists, "Search stayed up over the series page")
        return app
    }

    @MainActor
    func testHomeOnAResultsSeriesPageLeavesSearchClosed() {
        let app = openAResultFromSearch()

        app.buttons["Home"].tap()

        XCTAssertFalse(app.keyboards.firstMatch.waitForExistence(timeout: 2), "the Search keyboard came back over Home")
        XCTAssertFalse(app.textFields["Search series and people"].exists, "Search came back over Home")
        XCTAssertFalse(app.buttons["More actions for The Bear"].exists, "Home didn't pop to its root")
    }

    @MainActor
    func testBackFromAResultsSeriesPageBringsSearchBackWithItsQuery() {
        let app = openAResultFromSearch()

        // Back as the edge swipe: the vertical bar's Back has no stable label.
        app.coordinate(withNormalizedOffset: CGVector(dx: 0.005, dy: 0.5))
            .press(forDuration: 0.05, thenDragTo: app.coordinate(withNormalizedOffset: CGVector(dx: 0.9, dy: 0.5)))

        let field = app.textFields["Search series and people"]
        XCTAssertTrue(field.waitForExistence(timeout: 5), "Back didn't bring Search back")
        XCTAssertEqual(field.value as? String, "bear")
    }
}
