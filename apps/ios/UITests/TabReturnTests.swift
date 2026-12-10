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
