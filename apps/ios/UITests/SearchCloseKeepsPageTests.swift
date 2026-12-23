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
    func testClosingSearchGivesTheSeriesPageBack() {
        for orientation in [UIDeviceOrientation.portrait, .landscapeLeft] {
            let label = "orientation \(orientation.rawValue)"
            XCUIDevice.shared.orientation = orientation
            let app = XCUIApplication()
            app.launchArguments = ["-TVSDemo", "signedIn"]
            app.launch()
            XCTAssertTrue(app.buttons["Home"].waitForExistence(timeout: 30))

            var field = openSearch(in: app, label: label)
            field.typeText("bear")
            let result = app.buttons.matching(NSPredicate(format: "label BEGINSWITH 'The Bear'")).firstMatch
            XCTAssertTrue(result.waitForExistence(timeout: 5), "no result for bear (\(label))")
            result.tap()
            let actions = app.buttons["More actions for The Bear"]
            XCTAssertTrue(actions.waitForExistence(timeout: 10), "the series page didn't open (\(label))")

            for round in 1...2 {
                field = openSearch(in: app, label: label)
                let homeTab = app.tabBars.firstMatch.exists ? app.tabBars.buttons["Home"].firstMatch : app.buttons["Home"].firstMatch
                XCTAssertTrue(homeTab.isSelected, "round \(round): under Search the tab bar shows Search's tab, not Home (\(label))")
                closeIfOpen(field, in: app)
                XCTAssertTrue(homeTab.isSelected, "round \(round): after Search the tab bar shows Search's tab, not Home (\(label))")
                XCTAssertTrue(actions.waitForExistence(timeout: 3), "round \(round): the series page is gone after Search closed (\(label))")
                XCTAssertTrue(actions.isHittable, "round \(round): the series page isn't on screen after Search closed (\(label))")
            }
            app.terminate()
        }
    }
}
