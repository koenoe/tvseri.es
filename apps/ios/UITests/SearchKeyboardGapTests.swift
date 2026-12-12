import UIKit
import XCTest

/// Search's card sits 8 pt above the keyboard (DESIGN.md, Search), with
/// Recent showing and with results showing. 9 Dec: with Recent up the card
/// floated about 140 pt above the keyboard (the owner's Duo held tall; the
/// closed simulator shows it too). XCUI's keyboard frame starts at the keys,
/// below the suggestion bar, so the gap is read from the screenshot: the
/// card's white foot, then the dim, then the keyboard. Writes PNGs to
/// `SNAPSHOT_DIR` when the runner sets it.
final class SearchKeyboardGapTests: XCTestCase {
    override func setUp() {
        continueAfterFailure = false
    }

    @MainActor
    func testCardSitsEightPointsAboveTheKeyboard() throws {
        XCUIDevice.shared.orientation = .portrait
        let app = XCUIApplication()
        app.launchArguments = ["-TVSDemo", "signedOut"]
        app.launch()
        XCTAssertTrue(app.buttons["Home"].waitForExistence(timeout: 30))

        let field = openSearch(in: app)
        field.typeText("bear")
        let result = app.buttons.matching(NSPredicate(format: "label BEGINSWITH 'The Bear'")).firstMatch
        XCTAssertTrue(result.waitForExistence(timeout: 10), "no result for bear")
        try expectSearchCardGap(in: app, name: "search-results-closed")

        // A result opened from Search is a Recent chip the next time.
        result.tap()
        XCTAssertTrue(app.buttons["More actions for The Bear"].waitForExistence(timeout: 10))
        app.buttons["Home"].tap()
        _ = openSearch(in: app)
        let chip = app.buttons.matching(NSPredicate(format: "label CONTAINS 'The Bear'")).firstMatch
        XCTAssertTrue(chip.waitForExistence(timeout: 5), "no Recent chip")
        try expectSearchCardGap(in: app, name: "search-recent-closed")
    }

    @MainActor
    private func openSearch(in app: XCUIApplication) -> XCUIElement {
        // The tab bar's circle, not ShellView's invisible ⌘K / ⌘F buttons.
        let circle = app.buttons.matching(identifier: "Search").allElementsBoundByIndex.first { $0.frame.height >= 40 }
        XCTAssertNotNil(circle, "no Search circle in the tab bar")
        circle?.tap()
        let field = app.textFields["Search series and people"]
        XCTAssertTrue(field.waitForExistence(timeout: 5), "Search didn't open")
        return field
    }
}
