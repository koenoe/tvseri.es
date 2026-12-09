import XCTest

/// A long press on a series tile opens the Remote's keys over the lifted
/// tile (Overlays · Context menu board). Signed out they're the web's tile
/// Remote: Watched next episode, then Edit watch history…, Add to favourites
/// and Add to watchlist. The open menu is saved for the board pair: as an
/// attachment, and as a PNG in `SNAPSHOT_DIR` (`TEST_RUNNER_SNAPSHOT_DIR`)
/// when the runner sets it.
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
        XCTAssertTrue(tile.swipeOnScreen(in: app), "the Top Picks poster never came into view")

        tile.press(forDuration: 1.2)

        for key in ["Watched next episode", "Edit watch history…", "Add to favourites", "Add to watchlist"] {
            XCTAssertTrue(app.buttons[key].waitForExistence(timeout: 3), "the menu has no “\(key)”")
        }
        try save(XCUIScreen.main.screenshot(), as: "context-menu-closed-sim")
    }

    /// Edit watch history… opens the editor straight from the menu: the
    /// overlay host presents as the menu goes, with no wait of its own.
    @MainActor
    func testEditWatchHistoryFromTheMenuOpensTheEditor() throws {
        XCUIDevice.shared.orientation = .portrait
        let app = XCUIApplication()
        app.launchArguments = ["-TVSDemo", "signedOut"]
        app.launch()
        XCTAssertTrue(app.buttons["Home"].waitForExistence(timeout: 10))
        let tile = app.buttons["VisionQuest"]
        for _ in 0..<5 where !tile.isHittable {
            app.swipeUp()
        }
        XCTAssertTrue(tile.isHittable, "the Top Picks poster never came into view")

        tile.press(forDuration: 1.2)
        let edit = app.buttons["Edit watch history…"]
        XCTAssertTrue(edit.waitForExistence(timeout: 3))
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
