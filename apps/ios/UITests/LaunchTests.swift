import XCTest

final class LaunchTests: XCTestCase {
    @MainActor
    func testLaunchesToThePlaceholder() {
        let app = XCUIApplication()
        app.launch()

        XCTAssertTrue(app.staticTexts["tvseri.es"].waitForExistence(timeout: 10))
    }
}
