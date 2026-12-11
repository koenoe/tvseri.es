import XCTest

extension XCUIApplication {
    /// A row of the Library's menu: where the menu isn't showing (closed and
    /// held tall, or open wide put away) the menu button brings it first.
    @MainActor
    func openLibraryRow(_ title: String) {
        tapInLibraryMenu(buttons.matching(NSPredicate(format: "label BEGINSWITH %@", title)).firstMatch, named: title)
    }

    /// The identity at the menu's head: the way to the landing (owner,
    /// 10 Dec: no Overview row).
    @MainActor
    func openLibraryLanding() {
        tapInLibraryMenu(buttons["library-landing"].firstMatch, named: "landing")
    }

    /// Your Settings: the menu's own bar item, there while the menu shows.
    @MainActor
    func openLibrarySettings() {
        tapInLibraryMenu(buttons["library-settings"].firstMatch, named: "Settings")
    }

    @MainActor
    private func tapInLibraryMenu(_ target: XCUIElement, named name: String) {
        if !(target.exists && target.isHittable) {
            let toggle = buttons["side-panel-toggle"].firstMatch
            if toggle.waitForExistence(timeout: 5) { toggle.tap() }
        }
        XCTAssertTrue(target.waitForExistence(timeout: 10), "the Library's menu has no \(name)")
        target.scrollOnScreen(in: self)
        target.tap()
    }
}
