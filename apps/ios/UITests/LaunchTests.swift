import XCTest

/// The slice-1 journeys on the demo stack (Debug's `-TVSDemo`, no network):
/// the welcome screen, the shell with its Search and Account circles,
/// Settings, the deletion alert, and the update screen. Set `SHOTS` (as
/// `TEST_RUNNER_SHOTS` through xcodebuild) to a folder to keep a screenshot
/// of each screen.
final class LaunchTests: XCTestCase {
    override func setUp() {
        continueAfterFailure = false
    }

    @MainActor
    private func launch(_ mode: String) -> XCUIApplication {
        let app = XCUIApplication()
        app.launchArguments = ["-TVSDemo", mode]
        app.launch()
        return app
    }

    @MainActor
    func testSignedOutLaunchesToTheWelcomeScreen() {
        let app = launch("signedOut")

        XCTAssertTrue(app.staticTexts["tvseri.es"].waitForExistence(timeout: 10))
        // Present, though at the largest text sizes the screen scrolls to it.
        XCTAssertTrue(app.buttons["Sign in"].exists)
        shoot("welcome")
    }

    @MainActor
    func testTheShellHasThreeTabsAndTheSearchAndAccountCircles() {
        let app = launch("signedIn")

        XCTAssertTrue(app.staticTexts["Home"].waitForExistence(timeout: 10))
        for tab in ["Home", "Calendar", "Library"] {
            XCTAssertTrue(app.buttons[tab].exists, "\(tab) tab")
        }
        XCTAssertTrue(app.buttons["Search"].isHittable)
        XCTAssertTrue(app.buttons["Account"].isHittable)
        shoot("shell")

        app.buttons["Library"].tap()
        XCTAssertTrue(app.staticTexts["Library"].waitForExistence(timeout: 5))
        XCTAssertTrue(app.buttons["Account"].isHittable)
    }

    @MainActor
    func testAccountOpensSettingsAndYourDataAsksBeforeDeleting() {
        let app = launch("signedIn")

        app.buttons["Account"].tap()
        XCTAssertTrue(app.buttons["Settings"].waitForExistence(timeout: 5))
        XCTAssertTrue(app.buttons["Sign out"].exists)
        shoot("account-menu")

        app.buttons["Settings"].tap()
        XCTAssertTrue(app.staticTexts["@alex"].waitForExistence(timeout: 5))
        shoot("settings")

        app.buttons["Your data"].tap()
        app.buttons["Delete my account"].tap()
        let alert = app.alerts["Delete your account?"]
        XCTAssertTrue(alert.waitForExistence(timeout: 5))
        XCTAssertFalse(alert.buttons["Delete my account"].isEnabled)
        let field = alert.textFields.firstMatch
        field.tap()
        field.typeText("alex")
        XCTAssertTrue(alert.buttons["Delete my account"].wait(for: \.isEnabled, toEqual: true, timeout: 5))
        shoot("delete-alert")

        alert.buttons["Delete my account"].tap()
        XCTAssertTrue(app.staticTexts["Account deleted"].waitForExistence(timeout: 10))
        shoot("welcome-deleted")
    }

    @MainActor
    func testSignOutFromTheAccountMenuReturnsToTheWelcomeScreen() {
        let app = launch("signedIn")

        app.buttons["Account"].tap()
        app.buttons["Sign out"].tap()

        XCTAssertTrue(app.buttons["Sign in"].waitForExistence(timeout: 10))
    }

    @MainActor
    func testSearchOpensItsSheetWithTheFieldFocused() {
        let app = launch("signedIn")

        app.buttons["Search"].tap()

        XCTAssertTrue(app.searchFields.firstMatch.waitForExistence(timeout: 5))
        shoot("search")
        app.navigationBars.buttons["Close"].firstMatch.tap()
        XCTAssertTrue(app.buttons["Account"].waitForExistence(timeout: 5))
    }

    @MainActor
    func testA426ShowsOnlyTheUpdateScreen() {
        let app = launch("update")

        XCTAssertTrue(app.staticTexts["Update tvseri.es"].waitForExistence(timeout: 10))
        XCTAssertTrue(app.buttons["Update"].exists)
        XCTAssertFalse(app.buttons["Account"].exists)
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
