import XCTest

/// Edit profile on your own profile opens Settings at Profile, as the web's
/// link goes to /settings/profile (10 Dec, on the Duo: it did nothing, as the
/// Library's profile route dropped the action on its way down).
final class EditProfileTests: XCTestCase {
    override func setUp() {
        continueAfterFailure = false
    }

    @MainActor
    func testEditProfileOpensSettingsAtProfile() throws {
        XCUIDevice.shared.orientation = .portrait
        let app = XCUIApplication()
        app.launchArguments = ["-TVSDemo", "signedIn"]
        app.launch()
        XCTAssertTrue(app.buttons["Library"].waitForExistence(timeout: 30))
        app.buttons["Library"].tap()

        // Edit profile is a toolbar item only (owner, 10 Dec): closed, on the
        // Library menu's bar (`LibraryProfileActions`), not on a page's.
        let edit = app.navigationBars.buttons["Edit profile"].firstMatch
        XCTAssertTrue(edit.waitForExistence(timeout: 10))
        edit.tap()

        XCTAssertTrue(app.textFields["Username"].waitForExistence(timeout: 10), "Settings didn't open at Profile")
    }
}
