import XCTest

/// Your profile is edited in Settings (owner, 10 Dec: Edit profile folded
/// into Settings, whose gear sits beside your identity in the Library's
/// menu, never on a page's bar): the gear, then Profile, opens its fields,
/// as the web's /settings/profile.
final class EditProfileTests: XCTestCase {
    override func setUp() {
        continueAfterFailure = false
    }

    @MainActor
    func testTheMenusGearOpensSettingsWithYourProfile() throws {
        XCUIDevice.shared.orientation = .portrait
        let app = XCUIApplication()
        app.launchArguments = ["-TVSDemo", "signedIn"]
        app.launch()
        XCTAssertTrue(app.buttons["Library"].waitForExistence(timeout: 30))
        app.buttons["Library"].tap()

        XCTAssertFalse(app.buttons["Edit profile"].exists, "an Edit profile button besides Settings")
        app.openLibrarySettings()

        let profile = app.buttons.matching(NSPredicate(format: "label BEGINSWITH 'Profile'")).firstMatch
        XCTAssertTrue(profile.waitForExistence(timeout: 10), "Settings has no Profile")
        profile.tap()
        XCTAssertTrue(app.textFields["Username"].waitForExistence(timeout: 10), "Profile didn't open its fields")
    }
}
