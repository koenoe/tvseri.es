import XCTest

/// A Search result opens on the tab Search was opened over, in every tab,
/// signed in or out, upright (closed) and on its side (open wide). 9 Dec, on
/// the Duo: signed out on Library, a result closed Search and nothing opened,
/// as the signed-out Library's stack had no path or destinations to push on.
final class SearchPushTests: XCTestCase {
    override func setUp() {
        continueAfterFailure = true
    }

    override func tearDown() {
        XCUIDevice.shared.orientation = .portrait
    }

    @MainActor
    func testAResultOpensItsSeriesPageOnEveryTabSignedOut() {
        for orientation in [UIDeviceOrientation.portrait, .landscapeLeft] {
            for tab in ["Home", "Discover", "Library"] {
                let app = launch(signedIn: false, orientation: orientation, tab: tab)
                openSeries(in: app, label: "\(tab), signed out, \(orientation.rawValue)")
                app.terminate()
            }
        }
    }

    @MainActor
    func testAResultAndAMemberOpenOnEveryTabSignedIn() {
        for orientation in [UIDeviceOrientation.portrait, .landscapeLeft] {
            for tab in ["Home", "Discover", "Library"] {
                let label = "\(tab), signed in, \(orientation.rawValue)"
                var app = launch(signedIn: true, orientation: orientation, tab: tab)
                openSeries(in: app, label: label)
                app.terminate()

                app = launch(signedIn: true, orientation: orientation, tab: tab)
                let field = openSearch(in: app, label: label)
                field.typeText("@nina")
                let member = app.buttons.matching(NSPredicate(format: "label CONTAINS '@nina'")).firstMatch
                XCTAssertTrue(member.waitForExistence(timeout: 10), "no member for @nina (\(label))")
                member.tap()
                XCTAssertTrue(field.waitForNonExistence(timeout: 5), "Search stayed up over the profile (\(label))")
                XCTAssertTrue(
                    app.staticTexts.matching(NSPredicate(format: "label CONTAINS[c] 'nina'")).firstMatch.waitForExistence(timeout: 10),
                    "nina's profile didn't open (\(label))"
                )
                app.terminate()
            }
        }
    }

    @MainActor
    private func launch(signedIn: Bool, orientation: UIDeviceOrientation, tab: String) -> XCUIApplication {
        XCUIDevice.shared.orientation = orientation
        let app = XCUIApplication()
        app.launchArguments = ["-TVSDemo", signedIn ? "signedIn" : "signedOut"]
        app.launch()
        XCTAssertTrue(app.buttons["Home"].waitForExistence(timeout: 30))
        if tab != "Home" {
            app.buttons[tab].firstMatch.tap()
        }
        return app
    }

    @MainActor
    private func openSeries(in app: XCUIApplication, label: String) {
        let field = openSearch(in: app, label: label)
        field.typeText("bear")
        let result = app.buttons.matching(NSPredicate(format: "label BEGINSWITH 'The Bear'")).firstMatch
        XCTAssertTrue(result.waitForExistence(timeout: 5), "no result for bear (\(label))")
        result.tap()
        XCTAssertTrue(field.waitForNonExistence(timeout: 5), "Search stayed up (\(label))")
        XCTAssertTrue(app.buttons["More actions for The Bear"].waitForExistence(timeout: 10), "the series page didn't open (\(label))")
    }

    @MainActor
    private func openSearch(in app: XCUIApplication, label: String) -> XCUIElement {
        // The tab bar's circle, not ShellView's invisible ⌘K / ⌘F buttons.
        let circle = app.buttons.matching(identifier: "Search").allElementsBoundByIndex.first { $0.frame.height >= 40 }
        XCTAssertNotNil(circle, "no Search circle in the tab bar (\(label))")
        circle?.tap()
        let field = app.textFields["Search series and people"]
        XCTAssertTrue(field.waitForExistence(timeout: 5), "Search didn't open (\(label))")
        return field
    }
}
