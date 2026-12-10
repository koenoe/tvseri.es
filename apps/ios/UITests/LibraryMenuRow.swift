import XCTest

extension XCUIApplication {
    /// A row of the Library's menu: closed the page fills the screen, so
    /// the menu slides in from its button first.
    @MainActor
    func openLibraryRow(_ title: String) {
        let toggle = buttons["side-panel-toggle"].firstMatch
        if toggle.waitForExistence(timeout: 5), !toggle.isSelected { toggle.tap() }
        let row = buttons.matching(NSPredicate(format: "label BEGINSWITH %@", title)).firstMatch
        XCTAssertTrue(row.waitForExistence(timeout: 10), "the Library has no \(title) row")
        row.scrollOnScreen(in: self)
        row.tap()
    }
}
