import XCTest

/// Search in the app's window (DESIGN.md, Search): the hardware keyboard's
/// ⌘K and ⌘F open and close it, a signed-in member's `@handle` finds members
/// and opens their profile, and, for a screen recording, Search opened and
/// closed upright and on its side with the screen held still around it.
final class SearchOverlayTests: XCTestCase {
    override func setUp() {
        continueAfterFailure = false
    }

    /// ⌘K and ⌘F each close Search with its field focused, open it from
    /// Home and close the Search they opened, each key reported on its own.
    /// The simulator drops the first ⌘ chord typed while its software
    /// keyboard is up, whichever it is, as it swaps to the hardware keyboard
    /// (a device with one attached never shows the software keyboard), so an
    /// unbound one goes first.
    @MainActor
    func testCommandKAndCommandFOpenAndCloseSearch() {
        continueAfterFailure = true
        XCUIDevice.shared.orientation = .portrait
        let app = XCUIApplication()
        app.launchArguments = ["-TVSDemo", "signedOut"]
        app.launch()
        XCTAssertTrue(app.buttons["Home"].waitForExistence(timeout: 30))
        let field = app.textFields["Search series and people"]

        // An unbound ⌘J with the software keyboard up, where it does nothing.
        _ = openSearch(in: app)
        app.typeKey("j", modifierFlags: .command)
        closeIfOpen(field, in: app)
        XCTAssertFalse(field.exists)

        for key in ["k", "f"] {
            let name = "⌘\(key.uppercased())"
            _ = openSearch(in: app)
            app.typeKey(key, modifierFlags: .command)
            XCTAssertTrue(field.waitForNonExistence(timeout: 5), "\(name) didn't close focused Search")
            closeIfOpen(field, in: app)

            app.typeKey(key, modifierFlags: .command)
            XCTAssertTrue(field.waitForExistence(timeout: 5), "\(name) didn't open Search from Home")
            guard field.exists else { continue }
            XCTAssertTrue(app.keyboards.firstMatch.waitForExistence(timeout: 5), "\(name) opened Search without its keyboard")
            app.typeKey(key, modifierFlags: .command)
            XCTAssertTrue(field.waitForNonExistence(timeout: 5), "\(name) didn't close the Search it opened")
            closeIfOpen(field, in: app)
        }
    }

    @MainActor
    private func closeIfOpen(_ field: XCUIElement, in app: XCUIApplication) {
        guard field.exists else { return }
        // The circle, once it can take the tap: while the card still rides
        // the keyboard up, its hit point is off screen ({-1, -1}).
        let deadline = Date.now.addingTimeInterval(5)
        var circle: XCUIElement?
        while Date.now < deadline {
            circle = app.buttons.matching(identifier: "Close search").allElementsBoundByIndex.first { $0.frame.width < 80 && $0.isHittable }
            if circle != nil { break }
            usleep(100_000)
        }
        guard let circle else { return XCTFail("the Close circle never became tappable") }
        circle.tap()
        XCTAssertTrue(field.waitForNonExistence(timeout: 5), "the Close circle didn't close Search")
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
            closeIfOpen(field, in: app)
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
