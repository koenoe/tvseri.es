import XCTest

/// Search in the app's window (DESIGN.md, Search): the hardware keyboard's
/// ⌘K and ⌘F open it and ⌘F closes it, a signed-in member's `@handle` finds members
/// and opens their profile, and, for a screen recording, Search opened and
/// closed upright and on its side with the screen held still around it.
final class SearchOverlayTests: XCTestCase {
    override func setUp() {
        continueAfterFailure = false
    }

    /// ⌘K and ⌘F open Search from Home and ⌘F closes it with its field
    /// focused, each key reported on its own. The app has had focus first
    /// (Search opened from the tab bar's circle): straight after launch the
    /// simulator delivers neither key. Nor does it deliver ⌘K while a text
    /// field is focused, as it keeps that for its software-keyboard toggle
    /// (not even the focused field's own key handler hears it), so ⌘K
    /// closing Search is a check on the device.
    @MainActor
    func testCommandKAndCommandFOpenAndCloseSearch() {
        continueAfterFailure = true
        XCUIDevice.shared.orientation = .portrait
        let app = XCUIApplication()
        app.launchArguments = ["-TVSDemo", "signedOut"]
        app.launch()
        XCTAssertTrue(app.buttons["Home"].waitForExistence(timeout: 30))
        let field = app.textFields["Search series and people"]

        _ = openSearch(in: app)
        app.typeKey("f", modifierFlags: .command)
        XCTAssertTrue(field.waitForNonExistence(timeout: 5), "⌘F didn't close focused Search")
        closeIfOpen(field, in: app)

        for key in ["k", "f"] {
            let name = "⌘\(key.uppercased())"
            app.typeKey(key, modifierFlags: .command)
            XCTAssertTrue(field.waitForExistence(timeout: 5), "\(name) didn't open Search from Home")
            if field.exists {
                XCTAssertTrue(app.keyboards.firstMatch.waitForExistence(timeout: 5), "\(name) opened Search without its keyboard")
            }
            closeIfOpen(field, in: app)
        }
    }

    @MainActor
    private func closeIfOpen(_ field: XCUIElement, in app: XCUIApplication) {
        guard field.exists else { return }
        app.buttons.matching(identifier: "Close search").allElementsBoundByIndex.first { $0.frame.width < 80 }?.tap()
        _ = field.waitForNonExistence(timeout: 3)
    }

    @MainActor
    func testAMembersHandleFindsThemAndOpensTheirProfile() {
        XCUIDevice.shared.orientation = .portrait
        let app = XCUIApplication()
        app.launchArguments = ["-TVSDemo", "signedIn"]
        app.launch()
        XCTAssertTrue(app.buttons["Home"].waitForExistence(timeout: 30))

        let field = openSearch(in: app)
        field.typeText("@nina")
        let member = app.buttons.matching(NSPredicate(format: "label CONTAINS '@nina'")).firstMatch
        XCTAssertTrue(member.waitForExistence(timeout: 10), "no member for @nina")
        member.tap()

        XCTAssertTrue(field.waitForNonExistence(timeout: 5), "Search stayed up over the profile")
        XCTAssertTrue(app.staticTexts.matching(NSPredicate(format: "label CONTAINS[c] 'nina'")).firstMatch.waitForExistence(timeout: 10), "nina's profile didn't open")
    }

    /// Opens and closes Search upright (closed) and on its side (open wide),
    /// holding still around each step, while the runner records the screen.
    /// Runs only with `RECORD_SEARCH` set.
    @MainActor
    func testHoldSearchForARecording() throws {
        try XCTSkipUnless(ProcessInfo.processInfo.environment["RECORD_SEARCH"] != nil, "recording only")
        for orientation in [UIDeviceOrientation.portrait, .landscapeLeft] {
            XCUIDevice.shared.orientation = orientation
            let app = XCUIApplication()
            app.launchArguments = ["-TVSDemo", "signedOut"]
            app.launch()
            XCTAssertTrue(app.buttons["Home"].waitForExistence(timeout: 30))
            sleep(4)
            let field = openSearch(in: app)
            XCTAssertTrue(app.keyboards.firstMatch.waitForExistence(timeout: 5))
            sleep(2)
            app.buttons.matching(identifier: "Close search").allElementsBoundByIndex.first { $0.frame.width < 80 }?.tap()
            XCTAssertTrue(field.waitForNonExistence(timeout: 5))
            sleep(2)
            app.terminate()
        }
        XCUIDevice.shared.orientation = .portrait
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
