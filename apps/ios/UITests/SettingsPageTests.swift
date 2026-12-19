import XCTest

/// Settings as a page: the gear pushes it, a section comes in over its list,
/// Back and a swipe from the edge go one step at a time (a pass, its
/// section, the list, then out of Settings), and a tap on its tab leaves it.
/// Writes PNGs to `SNAPSHOT_DIR` when the runner sets it.
final class SettingsPageTests: XCTestCase {
    override func setUp() {
        continueAfterFailure = false
    }

    /// Beside the sidebar the gear is drawn on its card and its button lies
    /// in the page's bar over it: a finger on the one reaches the other
    @MainActor
    func testTheSidebarsGearOpensSettings() throws {
        let app = XCUIApplication()
        app.launchArguments = ["-TVSDemo", "signedIn"]
        app.launch()
        try turnWide(app)
        XCTAssertTrue(app.buttons["Library"].waitForExistence(timeout: 30))
        app.buttons["Library"].tap()
        let gear = app.buttons["library-settings"].firstMatch
        XCTAssertTrue(gear.waitForExistence(timeout: 10), "no gear")
        sleep(1)
        try shoot("gear-wide")
        gear.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.5)).tap()
        XCTAssertTrue(row("Your data", in: app).waitForExistence(timeout: 10), "the gear opened no Settings")
    }

    @MainActor
    func testBackGoesOneStepAtATimeAndTheTabLeaves() throws {
        XCUIDevice.shared.orientation = .portrait
        let app = XCUIApplication()
        let contract = URL(filePath: #filePath).deletingLastPathComponent().appending(path: "../../../contract/app").standardized
        app.launchArguments = [
            "-TVSDemo", "signedIn",
            "-TVSDemoAnswer", "/api/app/me/connections", contract.appending(path: "connections/linked.json").path,
            "-TVSDemoAnswer", "/api/app/me/connections/netflix", contract.appending(path: "connection-detail/live.json").path,
        ]
        app.launch()
        XCTAssertTrue(app.buttons["Library"].waitForExistence(timeout: 30))
        app.buttons["Library"].tap()
        app.openLibrarySettings()
        let data = row("Your data", in: app), apps = row("Connected apps", in: app)
        XCTAssertTrue(data.waitForExistence(timeout: 10), "the gear opened no Settings")
        try shoot("list")

        data.tap()
        let delete = app.buttons["Delete account"].firstMatch
        XCTAssertTrue(delete.waitForExistence(timeout: 10))
        try shoot("section")
        app.buttons["Back"].firstMatch.tap()
        XCTAssertTrue(data.waitForHittable(), "Back from a section isn't the list")

        data.tap()
        XCTAssertTrue(delete.waitForExistence(timeout: 10))
        swipeFromTheEdge(app)
        try shoot("swiped")
        XCTAssertTrue(data.waitForHittable(), "the swipe from a section isn't the list")

        apps.tap()
        let works = row("How it works", in: app), disconnect = row("Disconnect", in: app)
        XCTAssertTrue(works.waitForHittable())
        try shoot("apps")
        works.tap()
        XCTAssertTrue(works.waitForNonHittable())
        try shoot("how-it-works")
        app.buttons["Close"].firstMatch.tap()
        XCTAssertTrue(works.waitForHittable(), "Close leaves How it works' sheet up")

        // A pass opens on its page, and goes back by the bar, by a pull and
        // by the edge
        for way in ["back", "pull", "edge"] {
            row("Netflix", in: app).tap()
            XCTAssertTrue(disconnect.waitForExistence(timeout: 5), "the pass didn't open")
            sleep(1)
            switch way {
            case "back":
                try shoot("pass")
                app.buttons["Back"].firstMatch.tap()
            case "pull":
                app.coordinate(withNormalizedOffset: CGVector(dx: 0.4, dy: 0.25))
                    .press(forDuration: 0.05, thenDragTo: app.coordinate(withNormalizedOffset: CGVector(dx: 0.4, dy: 0.8)), withVelocity: .fast, thenHoldForDuration: 0)
            default:
                swipeFromTheEdge(app)
            }
            XCTAssertTrue(works.waitForHittable(), "\(way) from a pass isn't Connected apps")
        }
        swipeFromTheEdge(app)
        XCTAssertTrue(data.waitForHittable(), "the swipe from Connected apps isn't the list")

        // Out of Settings, and in again: at its list, left by its tab
        swipeFromTheEdge(app)
        XCTAssertTrue(data.waitForNonExistence(timeout: 5), "Settings stayed after the swipe from its list")
        try shoot("left")
        app.openLibrarySettings()
        XCTAssertTrue(data.waitForHittable())
        data.tap()
        XCTAssertTrue(delete.waitForExistence(timeout: 10))
        app.buttons["Library"].tap()
        XCTAssertTrue(data.waitForNonExistence(timeout: 5), "a tap on its tab left Settings open")
    }

    @MainActor
    private func row(_ title: String, in app: XCUIApplication) -> XCUIElement {
        app.buttons.matching(NSPredicate(format: "label BEGINSWITH %@", title)).firstMatch
    }

    @MainActor
    private func swipeFromTheEdge(_ app: XCUIApplication) {
        let edge = app.coordinate(withNormalizedOffset: CGVector(dx: 0, dy: 0.5))
        edge.press(forDuration: 0.05, thenDragTo: app.coordinate(withNormalizedOffset: CGVector(dx: 0.8, dy: 0.5)), withVelocity: .fast, thenHoldForDuration: 0)
    }

    @MainActor
    private func shoot(_ name: String) throws {
        guard let folder = ProcessInfo.processInfo.environment["SNAPSHOT_DIR"] else { return }
        sleep(1)
        try XCUIScreen.main.screenshot().pngRepresentation.write(to: URL(filePath: folder).appending(path: "settings-page-\(name).png"))
    }
}

private extension XCUIElement {
    @MainActor
    func waitForHittable() -> Bool {
        wait(for: \.isHittable, toEqual: true, timeout: 5)
    }

    @MainActor
    func waitForNonHittable() -> Bool {
        wait(for: \.isHittable, toEqual: false, timeout: 5)
    }
}
