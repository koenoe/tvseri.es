import XCTest

/// Your profile is edited in Settings (owner, 10 Dec: Edit profile folded
/// into Settings, the Library menu's own bar item, never on a page's bar):
/// Settings, then Profile, opens its fields, as the web's /settings/profile.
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

        // A change brings Save to the bar; saved, it says so and leaves
        let save = app.buttons["Save changes"].firstMatch
        XCTAssertFalse(save.exists, "Save with nothing changed")
        app.textFields["Name"].firstMatch.tap()
        app.textFields["Name"].firstMatch.typeText("s")
        XCTAssertTrue(save.waitForExistence(timeout: 5), "no Save for a change")
        try shoot("save")
        // A swipe from the edge never throws a change away
        app.coordinate(withNormalizedOffset: CGVector(dx: 0, dy: 0.3))
            .press(forDuration: 0.05, thenDragTo: app.coordinate(withNormalizedOffset: CGVector(dx: 0.9, dy: 0.3)), withVelocity: .fast, thenHoldForDuration: 0)
        XCTAssertTrue(save.waitForExistence(timeout: 3) && app.textFields["Name"].firstMatch.isHittable, "the swipe left a changed form")
        save.tap()
        XCTAssertTrue(app.staticTexts["Profile saved"].firstMatch.waitForExistence(timeout: 5), "nothing says it saved")
        try shoot("saved")
        XCTAssertTrue(save.waitForNonExistence(timeout: 5), "Save stayed with nothing to save")
    }

    @MainActor
    private func shoot(_ name: String) throws {
        guard let folder = ProcessInfo.processInfo.environment["SNAPSHOT_DIR"] else { return }
        try XCUIScreen.main.screenshot().pngRepresentation.write(to: URL(filePath: folder).appending(path: "edit-profile-\(name).png"))
    }
}
