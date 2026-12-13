import XCTest

/// The journeys on the demo stack (Debug's `-TVSDemo`, no network): the
/// tabs signed out and signed in, a tile to its series page and the Remote,
/// the Library's gear to Settings, the deletion alert, and the update screen. Set `SHOTS` (as
/// `TEST_RUNNER_SHOTS` through xcodebuild) to a folder to keep a screenshot
/// of each screen.
final class LaunchTests: XCTestCase {
    override func setUp() {
        continueAfterFailure = false
    }

    @MainActor
    private func launch(_ mode: String, keepingAStore: Bool = false) -> XCUIApplication {
        let app = XCUIApplication()
        app.launchArguments = ["-TVSDemo", mode] + (keepingAStore ? ["-TVSDemoKeptStore"] : [])
        app.launch()
        return app
    }

    @MainActor
    func testSignedOutOpensHomeWithTheTabsAndNothingTopRight() {
        let app = launch("signedOut")

        XCTAssertTrue(app.buttons["Home"].waitForExistence(timeout: 10))
        for tab in ["Home", "Discover", "Library"] {
            XCTAssertTrue(app.buttons[tab].exists, "\(tab) tab")
        }
        // Home is open to all: no Sign in and no circles up top.
        XCTAssertFalse(app.buttons["Sign in"].exists)
        XCTAssertFalse(app.buttons["Account"].exists)
        shoot("signed-out-home")

        app.buttons["Discover"].tap()
        // Discover is open to all, Duration first.
        XCTAssertTrue(app.staticTexts["Duration"].firstMatch.waitForExistence(timeout: 5))
        shoot("discover")

        app.buttons["Library"].tap()
        XCTAssertTrue(app.staticTexts["S04E01"].waitForExistence(timeout: 5))
        XCTAssertTrue(app.buttons["Sign in"].exists)
        XCTAssertTrue(app.buttons["Keep browsing"].exists)
        // Signed out, Settings is the Library bar's one item: its rows (Sign in, privacy, acknowledgements) need a way in.
        XCTAssertTrue(app.buttons["Settings"].exists)
        shoot("signed-out-library")
    }

    @MainActor
    func testATileOpensItsSeriesWithShareAndTheRemoteAndBackReturns() {
        let app = launch("signedOut")
        let tile = app.buttons["VisionQuest"]
        XCTAssertTrue(app.buttons["Home"].waitForExistence(timeout: 10))
        XCTAssertTrue(tile.scrollOnScreen(in: app), "the Top Picks poster never came into view: \(tile.placement(in: app))")

        tile.tap()

        let more = app.buttons["More actions for The Bear"]
        XCTAssertTrue(more.waitForExistence(timeout: 10))
        XCTAssertTrue(app.buttons["Share"].exists)
        shoot("series")

        more.tap()
        XCTAssertTrue(app.buttons["Watched next episode"].waitForExistence(timeout: 5))
        for key in ["Edit watch history", "Add to favourites", "Add to watchlist"] {
            XCTAssertTrue(app.buttons[key].exists, key)
        }
        shoot("remote")
        app.buttons["Close"].firstMatch.tap()
        XCTAssertTrue(more.waitForExistence(timeout: 5))

        // Back as the edge swipe: the vertical bar's Back has no stable label.
        app.coordinate(withNormalizedOffset: CGVector(dx: 0.005, dy: 0.5))
            .press(forDuration: 0.05, thenDragTo: app.coordinate(withNormalizedOffset: CGVector(dx: 0.9, dy: 0.5)))
        XCTAssertTrue(tile.waitForExistence(timeout: 5))
        XCTAssertFalse(more.exists)
    }

    @MainActor
    func testLibraryHasAGearForSettingsAndYourDataAsksBeforeDeleting() {
        let app = launch("signedIn")

        app.buttons["Library"].tap()
        // Signed in, Settings is the menu's own bar item.
        shoot("library")
        app.openLibrarySettings()
        XCTAssertTrue(app.buttons["Your data"].waitForExistence(timeout: 5))
        XCTAssertTrue(app.buttons["Sign out"].exists)
        shoot("settings")

        app.buttons["Your data"].tap()
        app.buttons["Delete account"].tap()
        let alert = app.alerts["Delete your account?"]
        XCTAssertTrue(alert.waitForExistence(timeout: 5))
        XCTAssertFalse(alert.buttons["Delete my account"].isEnabled)
        let field = alert.textFields.firstMatch
        field.tap()
        field.typeText("alex")
        XCTAssertTrue(alert.buttons["Delete my account"].wait(for: \.isEnabled, toEqual: true, timeout: 5))
        shoot("delete-alert")

        alert.buttons["Delete my account"].tap()
        let deleted = app.alerts["Account deleted"]
        XCTAssertTrue(deleted.waitForExistence(timeout: 10))
        shoot("account-deleted")
        deleted.buttons.firstMatch.tap()
        XCTAssertTrue(app.staticTexts["S04E01"].waitForExistence(timeout: 5))
        XCTAssertTrue(app.buttons["Sign in"].exists)
    }

    @MainActor
    func testSigningOutKeepsLibraryAndShowsItSignedOut() {
        // Signed in with a service's web store kept: the sign-out forgets it, and
        // must not close the app over it (12 Dec)
        let app = launch("signedIn", keepingAStore: true)
        app.buttons["Library"].tap()
        app.openLibrarySettings()

        app.buttons["Sign out"].firstMatch.tap()
        // Asks first (the Settings board).
        let confirm = app.sheets.buttons["Sign out"].firstMatch
        XCTAssertTrue(confirm.waitForExistence(timeout: 5))
        confirm.tap()

        XCTAssertTrue(app.staticTexts["S04E01"].waitForExistence(timeout: 10))
        XCTAssertTrue(app.buttons["Sign in"].exists)
        XCTAssertTrue(app.buttons["Library"].isSelected)
    }

    @MainActor
    func testA426ShowsOnlyTheUpdateScreen() {
        let app = launch("update")

        XCTAssertTrue(app.staticTexts["Update tvseri.es"].waitForExistence(timeout: 10))
        XCTAssertTrue(app.buttons["Update"].exists)
        XCTAssertFalse(app.buttons["Home"].exists)
        shoot("update")
    }

    /// Keeps a screenshot of the screen when `SHOTS` names a folder.
    @MainActor
    private func shoot(_ name: String) {
        let shot = XCUIScreen.main.screenshot()
        let attachment = XCTAttachment(screenshot: shot)
        attachment.name = name
        attachment.lifetime = .keepAlways
        add(attachment)
        guard let folder = ProcessInfo.processInfo.environment["SHOTS"], !folder.isEmpty else { return }
        let prefix = ProcessInfo.processInfo.environment["SHOTS_PREFIX"] ?? ""
        try? shot.pngRepresentation.write(to: URL(filePath: folder).appending(path: "\(prefix)\(name).png"))
    }
}
