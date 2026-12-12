import XCTest

/// Search's Back return (DESIGN.md, Search): a typed search's result opens in
/// the current tab and Back brings Search back with the query. 9 Dec: tapping
/// Home on that series page popped Home to root, which read as Back, so the
/// Search overlay came back over Home. 11 Dec (the owner's Duo held tall,
/// from the Library's Watching page): Back brought the card back with its
/// results but its field and Close under the keyboard.
final class SearchReturnTests: XCTestCase {
    override func setUp() {
        continueAfterFailure = false
    }

    private enum Start: String {
        case home, discover, library
    }

    @MainActor
    private func openAResultFromSearch(on start: Start = .home) -> XCUIApplication {
        XCUIDevice.shared.orientation = .portrait
        let app = XCUIApplication()
        app.launchArguments = ["-TVSDemo", start == .library ? "signedIn" : "signedOut"]
        app.launch()
        XCTAssertTrue(app.buttons["Home"].waitForExistence(timeout: 30))
        switch start {
        case .home:
            break
        case .discover:
            app.buttons["Discover"].tap()
        case .library:
            app.buttons["Library"].tap()
            app.openLibraryRow("Watching")
            XCTAssertTrue(app.buttons["Select"].waitForExistence(timeout: 10), "the Watching page didn't open")
        }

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
    func testBackFromAResultsSeriesPageBringsSearchBackWithItsQuery() throws {
        try expectSearchBack(from: .home)
    }

    @MainActor
    func testBackOnDiscoverBringsSearchBackAsItWas() throws {
        try expectSearchBack(from: .discover)
    }

    @MainActor
    func testBackOnTheLibrarysWatchingPageBringsSearchBackAsItWas() throws {
        try expectSearchBack(from: .library)
    }

    /// Back brings the same Search: the field with its query above the
    /// keyboard, Close beside it, the dim behind and the results.
    @MainActor
    private func expectSearchBack(from start: Start) throws {
        let app = openAResultFromSearch(on: start)

        // Back as the edge swipe: the vertical bar's Back has no stable label.
        app.coordinate(withNormalizedOffset: CGVector(dx: 0.005, dy: 0.5))
            .press(forDuration: 0.05, thenDragTo: app.coordinate(withNormalizedOffset: CGVector(dx: 0.9, dy: 0.5)))

        let name = "search-back-\(start.rawValue)"
        let field = app.textFields["Search series and people"]
        XCTAssertTrue(field.waitForExistence(timeout: 5), "\(name): Back didn't bring Search back")
        XCTAssertEqual(field.value as? String, "bear", name)
        XCTAssertTrue(
            app.buttons.matching(NSPredicate(format: "label BEGINSWITH 'The Bear'")).firstMatch.waitForExistence(timeout: 5),
            "\(name): Search came back without its results"
        )
        // The dim is Search's own (a button named Close search, as its circle).
        XCTAssertTrue(app.buttons.matching(identifier: "Close search").allElementsBoundByIndex.contains { $0.frame.width >= 80 }, "\(name): no dim behind the card")
        let keyboard = app.keyboards.firstMatch
        XCTAssertTrue(keyboard.waitForExistence(timeout: 5), "\(name): Back brought Search back without its keyboard")
        sleep(1)
        XCTAssertLessThan(field.frame.maxY, keyboard.frame.minY, "\(name): the field sits under the keyboard (field \(field.frame), keyboard \(keyboard.frame))")
        try expectSearchCardGap(in: app, name: name)
    }
}
