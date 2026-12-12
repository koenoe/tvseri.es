import XCTest

/// A long press on a series tile opens its menu over the lifted tile
/// (Overlays · Context menu board). Signed out a discovery tile offers only
/// Sign in to track, and no Share (`SeriesMenuKeys`; audit KT1, 11 Dec). The
/// open menu is saved for the board pair: as an attachment, and as a PNG in
/// `SNAPSHOT_DIR` (`TEST_RUNNER_SNAPSHOT_DIR`) when the runner sets it.
final class ContextMenuTests: XCTestCase {
    override func setUp() {
        continueAfterFailure = false
    }

    @MainActor
    func testALongPressOnAPosterListsTheSignedOutKeys() throws {
        XCUIDevice.shared.orientation = .portrait
        let app = XCUIApplication()
        app.launchArguments = ["-TVSDemo", "signedOut"]
        app.launch()
        XCTAssertTrue(app.buttons["Home"].waitForExistence(timeout: 10))
        let tile = app.buttons["VisionQuest"]
        XCTAssertTrue(tile.scrollOnScreen(in: app), "the Top Picks poster never came into view: \(tile.placement(in: app))")

        tile.press(forDuration: 1.2)

        for key in ["Sign in to track"] {
            XCTAssertTrue(app.buttons[key].waitForExistence(timeout: 3), "the menu has no “\(key)”")
        }
        try save(XCUIScreen.main.screenshot(), as: "context-menu-closed-sim")
    }

    /// Edit watch history on a series you're watching opens the editor
    /// straight from the menu: the overlay host presents as the menu goes,
    /// with no wait of its own (`HomeScreen.openHistory`, as the Library's
    /// `ProfilePresenter.openHistory`).
    @MainActor
    func testEditWatchHistoryFromTheMenuOpensTheEditor() throws {
        XCUIDevice.shared.orientation = .portrait
        let app = XCUIApplication()
        app.launchArguments = ["-TVSDemo", "signedIn"]
        app.launch()
        // Home's Continue watching card (the landing has no Up next since
        // 11 Dec: Home owns it), whichever series the demo puts there: the
        // first ⋯ on Home names it, and the card is the button its label
        // starts with.
        XCTAssertTrue(app.staticTexts["Continue watching"].waitForExistence(timeout: 10), "Home has no Continue watching")
        let more = app.buttons.matching(NSPredicate(format: "label BEGINSWITH 'More actions for '")).firstMatch
        XCTAssertTrue(more.waitForExistence(timeout: 10), "Continue watching has no card")
        let series = String(more.label.dropFirst("More actions for ".count))
        let card = app.buttons.matching(NSPredicate(format: "label BEGINSWITH %@", "\(series), ")).firstMatch
        XCTAssertTrue(card.scrollOnScreen(in: app), "the \(series) card never came into view: \(card.placement(in: app))")
        card.press(forDuration: 1.2)
        let edit = app.buttons["Edit watch history"]
        XCTAssertTrue(edit.waitForExistence(timeout: 3), "the card's menu has no Edit watch history")
        edit.tap()

        XCTAssertTrue(app.staticTexts["Watch history"].waitForExistence(timeout: 5), "the editor never opened from the menu")
        try save(XCUIScreen.main.screenshot(), as: "context-menu-history-sim")
    }

    private func save(_ screenshot: XCUIScreenshot, as name: String) throws {
        let attachment = XCTAttachment(screenshot: screenshot)
        attachment.name = name
        attachment.lifetime = .keepAlways
        add(attachment)
        if let folder = ProcessInfo.processInfo.environment["SNAPSHOT_DIR"] {
            try screenshot.pngRepresentation.write(to: URL(filePath: folder).appending(path: "\(name).png"))
        }
    }
}
