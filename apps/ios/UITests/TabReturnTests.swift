import XCTest

/// A member's Home draws its sections in order, never piled on one another,
/// at launch and after a round of the tabs (owner on the Duo, 9 Dec: every
/// personal row drawn at the top, over the Spotlight).
final class TabReturnTests: XCTestCase {
    override func setUp() {
        continueAfterFailure = true
    }

    @MainActor
    func testHomeAfterTheLibraryKeepsItsSectionsInOrder() {
        let app = XCUIApplication()
        app.launchArguments = ["-TVSDemo", "signedIn"]
        app.launch()
        XCTAssertTrue(app.buttons["Home"].waitForExistence(timeout: 10))
        let continueHeader = app.staticTexts["Continue watching"]
        let weekHeader = app.staticTexts["This week for you"]
        XCTAssertTrue(continueHeader.waitForExistence(timeout: 10))
        sleep(2)
        shoot("1-home")
        let before = gap(continueHeader, weekHeader)
        XCTAssertGreaterThan(before, 150, "This week sits \(before) pt under Continue watching at launch: Home's sections are piled")

        for tab in ["Library", "Home", "Discover", "Home", "Library", "Home"] {
            app.buttons[tab].tap()
            sleep(2)
            shoot("2-\(tab.lowercased())")
        }
        XCTAssertTrue(continueHeader.waitForExistence(timeout: 5))
        sleep(3)
        shoot("3-home-after")
        let after = gap(continueHeader, weekHeader)
        XCTAssertGreaterThan(after, 150, "This week sits \(after) pt under Continue watching (was \(before)): Home's sections are piled")
        XCTAssertEqual(after, before, accuracy: 2, "Home moved after the tab round trip")
    }

    /// A tab's toolbar items leave with it (owner on the Duo, 11 Dec: Your
    /// year's Filter and Share stayed in the vertical bar over Home, and did
    /// nothing): each Library page with actions, then Home, whose bar holds
    /// none. Closed, the simulator's pose with the vertical bar.
    @MainActor
    func testTheLibrarysItemsLeaveWithItsTab() {
        let app = XCUIApplication()
        app.launchArguments = ["-TVSDemo", "signedIn"]
        app.launch()
        XCTAssertTrue(app.buttons["Library"].waitForExistence(timeout: 10))
        let pages: [(row: String, items: [String])] = [
            ("Your year", ["Filter", "Share"]),
            ("Calendar", ["Today", "Previous month", "Next month", "Filter"]),
            ("History", ["Filter"]),
            ("Watching", ["Filter", "Select"]),
            ("Circle", ["Find people"]),
        ]
        for page in pages {
            app.buttons["Library"].tap()
            app.openLibraryRow(page.row)
            let first = barItem(page.items[0], in: app)
            XCTAssertTrue(first.waitForExistence(timeout: 10), "\(page.row): no \(page.items[0]) on the page")
            sleep(1)
            app.buttons["Home"].tap()
            XCTAssertTrue(app.staticTexts["Continue watching"].waitForExistence(timeout: 10), "\(page.row): Home didn't show")
            sleep(1)
            shoot("leak-\(page.row.lowercased())-home")
            for item in page.items {
                let found = barItem(item, in: app)
                XCTAssertFalse(found.exists && found.isHittable, "\(page.row)'s \(item) is on Home's bar")
            }
        }
    }

    /// A series' Share and ⋯ leave with the tab it was pushed on.
    @MainActor
    func testASeriesItemsLeaveWithItsTab() {
        let app = XCUIApplication()
        app.launchArguments = ["-TVSDemo", "signedIn", "-TVSOpenSeries", "153312"]
        app.launch()
        let share = barItem("Share", in: app)
        XCTAssertTrue(share.waitForExistence(timeout: 20), "the series page has no Share")
        sleep(1)
        app.buttons["Discover"].tap()
        sleep(2)
        shoot("leak-series-discover")
        XCTAssertFalse(share.exists && share.isHittable, "the series' Share is on Discover's bar")
    }

    private func barItem(_ label: String, in app: XCUIApplication) -> XCUIElement {
        app.buttons.matching(NSPredicate(format: "label BEGINSWITH %@", label)).firstMatch
    }

    private func gap(_ upper: XCUIElement, _ lower: XCUIElement) -> CGFloat {
        guard upper.exists, lower.exists else { return -1 }
        return lower.frame.minY - upper.frame.minY
    }

    @MainActor
    private func shoot(_ name: String) {
        let shot = XCUIScreen.main.screenshot()
        let attachment = XCTAttachment(screenshot: shot)
        attachment.name = name
        attachment.lifetime = .keepAlways
        add(attachment)
        guard let folder = ProcessInfo.processInfo.environment["SHOTS"], !folder.isEmpty else { return }
        try? shot.pngRepresentation.write(to: URL(filePath: folder).appending(path: "tabreturn-\(name).png"))
    }
}
