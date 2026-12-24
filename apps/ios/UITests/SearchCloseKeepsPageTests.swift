import XCTest

/// Search opened with the tab bar's circle and closed with nothing typed
/// gives the series page back (owner, 12 Dec, on the Duo closed: the window
/// went black but for the bars). A real tap: the window suite
/// (`SearchClosePageTests`) drives the tab controller as SwiftUI hears it.
final class SearchCloseKeepsPageTests: XCTestCase {
    override func setUp() {
        continueAfterFailure = true
    }

    @MainActor
    override func tearDown() async throws {
        XCUIDevice.shared.orientation = .portrait
    }

    @MainActor
    func testClosingSearchGivesTheSeriesPageBack() throws {
        try closeSearchOverASeries(wide: false)
    }

    @MainActor
    func testClosingSearchGivesTheSeriesPageBackOpenWide() throws {
        try closeSearchOverASeries(wide: true)
    }

    @MainActor
    private func closeSearchOverASeries(wide: Bool) throws {
        XCUIDevice.shared.orientation = wide ? .landscapeLeft : .portrait
        let app = launchDemo(.signedIn, tab: "Home")
        if wide { try turnWide(app) }

        var field = openSearch(in: app)
        field.typeText("bear")
        let result = app.buttons.matching(NSPredicate(format: "label BEGINSWITH 'The Bear'")).firstMatch
        XCTAssertTrue(result.waitForExistence(timeout: 5), "no result for bear")
        result.tap()
        let actions = app.buttons["More actions for The Bear"]
        XCTAssertTrue(actions.waitForExistence(timeout: 10), "the series page didn't open")

        for round in 1...2 {
            field = openSearch(in: app, label: "round \(round)")
            let homeTab = app.tabBars.firstMatch.exists ? app.tabBars.buttons["Home"].firstMatch : app.buttons["Home"].firstMatch
            XCTAssertTrue(homeTab.isSelected, "round \(round): under Search the tab bar shows Search's tab, not Home")
            closeIfOpen(field, in: app)
            XCTAssertTrue(homeTab.isSelected, "round \(round): after Search the tab bar shows Search's tab, not Home")
            XCTAssertTrue(actions.waitForExistence(timeout: 3), "round \(round): the series page is gone after Search closed")
            XCTAssertTrue(actions.isHittable, "round \(round): the series page isn't on screen after Search closed")
        }
    }
}
