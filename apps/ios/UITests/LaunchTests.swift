import XCTest

/// The journeys on the demo stack (Debug's `-TVSDemo`, no network): the
/// tabs signed out and signed in, a tile to its series page and the Remote,
/// the Library's gear to Settings, the deletion alert, and the update screen.
final class LaunchTests: XCTestCase {
    override func setUp() {
        continueAfterFailure = false
    }

    @MainActor
    func testSignedOutOpensHomeWithTheTabsAndNothingTopRight() {
        let app = launchDemo(.signedOut)

        XCTAssertTrue(app.buttons["Home"].waitForExistence(timeout: 10))
        for tab in ["Home", "Discover", "Library"] {
            XCTAssertTrue(app.buttons[tab].exists, "\(tab) tab")
        }
        // Home is open to all: no Sign in and no circles up top.
        XCTAssertFalse(app.buttons["Sign in"].exists)
        XCTAssertFalse(app.buttons["Account"].exists)
        shoot("launch-signed-out-home")

        app.buttons["Discover"].tap()
        // Discover is open to all, Duration first.
        XCTAssertTrue(app.staticTexts["Duration"].firstMatch.waitForExistence(timeout: 5))
        shoot("launch-discover")

        app.buttons["Library"].tap()
        XCTAssertTrue(app.staticTexts["S04E01"].waitForExistence(timeout: 5))
        // Apple's button beside Keep browsing, and the line to the other ways.
        for way in ["Continue with Apple", "Keep browsing", "Other ways to sign in"] {
            XCTAssertTrue(app.buttons[way].exists, way)
        }
        // Signed out, Settings is the Library bar's one item: its rows (Sign in, privacy, acknowledgements) need a way in.
        XCTAssertTrue(app.buttons["Settings"].exists)
        shoot("launch-signed-out-library")
    }

    @MainActor
    func testATileOpensItsSeriesWithShareAndTheRemoteAndBackReturns() {
        let app = launchDemo(.signedOut)
        let tile = app.buttons["VisionQuest"]
        XCTAssertTrue(app.buttons["Home"].waitForExistence(timeout: 10))
        XCTAssertTrue(tile.scrollOnScreen(in: app), "the Top Picks poster never came into view: \(tile.placement(in: app))")

        tile.tap()

        let more = app.buttons["More actions for The Bear"]
        XCTAssertTrue(more.waitForExistence(timeout: 10))
        XCTAssertTrue(app.buttons["Share"].exists)
        shoot("launch-series")

        more.tap()
        XCTAssertTrue(app.buttons["Watched next episode"].waitForExistence(timeout: 5))
        for key in ["Edit watch history", "Add to favourites", "Add to watchlist"] {
            XCTAssertTrue(app.buttons[key].exists, key)
        }
        shoot("launch-remote")
        app.buttons["Close"].firstMatch.tap()
        XCTAssertTrue(more.waitForExistence(timeout: 5))

        swipeBack(app)
        XCTAssertTrue(tile.waitForExistence(timeout: 5))
        XCTAssertFalse(more.exists)
    }

    @MainActor
    func testLibraryHasAGearForSettingsAndYourDataAsksBeforeDeleting() {
        let app = launchDemo(.signedIn)

        app.buttons["Library"].tap()
        // Signed in, Settings is the menu's own bar item.
        shoot("launch-library")
        app.openLibrarySettings()
        XCTAssertTrue(app.buttons["Your data"].waitForExistence(timeout: 5))
        XCTAssertTrue(app.buttons["Sign out"].exists)
        shoot("launch-settings")

        app.buttons["Your data"].tap()
        app.buttons["Delete account"].tap()
        let alert = app.alerts["Delete your account?"]
        XCTAssertTrue(alert.waitForExistence(timeout: 5))
        XCTAssertFalse(alert.buttons["Delete my account"].isEnabled)
        let field = alert.textFields.firstMatch
        field.tap()
        field.typeText("alex")
        XCTAssertTrue(alert.buttons["Delete my account"].wait(for: \.isEnabled, toEqual: true, timeout: 5))
        shoot("launch-delete-alert")

        alert.buttons["Delete my account"].tap()
        let deleted = app.alerts["Account deleted"]
        XCTAssertTrue(deleted.waitForExistence(timeout: 10))
        shoot("launch-account-deleted")
        deleted.buttons.firstMatch.tap()
        XCTAssertTrue(app.staticTexts["S04E01"].waitForExistence(timeout: 5))
        XCTAssertTrue(app.buttons["Continue with Apple"].exists)
    }

    @MainActor
    func testSigningOutKeepsLibraryAndShowsItSignedOut() {
        let app = launchDemo(.signedIn)
        app.buttons["Library"].tap()
        app.openLibrarySettings()

        app.buttons["Sign out"].firstMatch.tap()
        // Asks first (the Settings board).
        let confirm = app.sheets.buttons["Sign out"].firstMatch
        XCTAssertTrue(confirm.waitForExistence(timeout: 5))
        confirm.tap()

        XCTAssertTrue(app.staticTexts["S04E01"].waitForExistence(timeout: 10))
        XCTAssertTrue(app.buttons["Continue with Apple"].exists)
        XCTAssertTrue(app.buttons["Library"].isSelected)
    }

    @MainActor
    func testA426ShowsOnlyTheUpdateScreen() {
        let app = launchDemo(.update)

        XCTAssertTrue(app.staticTexts["S04E26"].waitForExistence(timeout: 10))
        XCTAssertTrue(app.buttons["Update"].exists)
        XCTAssertFalse(app.buttons["Home"].exists)
        shoot("launch-update")
    }
}
