import XCTest

/// A hard flick runs far past the tiles drawn when the finger lifts, and
/// still lands with a tile on the page margin: SwiftUI aims again on the
/// way, which only a real flick shows (`aRowLandsOnATileAsFarAsTheFlickGoes`
/// holds the short ones, in every pose).
final class RowLandingTests: XCTestCase {
    override func setUp() {
        continueAfterFailure = false
    }

    @MainActor
    func testAHardFlickLandsOnATile() throws {
        XCUIDevice.shared.orientation = .portrait
        let app = XCUIApplication()
        app.launchArguments = ["-TVSDemo", "signedOut"]
        app.launch()
        defer { app.terminate() }

        // Twenty numbered posters, the last eleven in wider tiles.
        XCTAssertTrue(app.buttons["Discover"].waitForExistence(timeout: 30), "no Discover tab")
        app.buttons["Discover"].tap()
        let head = app.staticTexts["All-time favourites"]
        XCTAssertTrue(head.waitForExistence(timeout: 20), "Discover didn't open")
        XCTAssertTrue(head.scrollOnScreen(in: app), "the numbered row never came into view")

        let corner = app.coordinate(withNormalizedOffset: .zero)
        corner.withOffset(CGVector(dx: 16, dy: head.frame.minY))
            .press(forDuration: 0.05, thenDragTo: corner.withOffset(CGVector(dx: 16, dy: 90)), withVelocity: .default, thenHoldForDuration: 0.4)
        let y = head.frame.maxY + 130
        func posters() -> [XCUIElement] {
            app.buttons.allElementsBoundByIndex.filter {
                $0.frame.minY < y && $0.frame.maxY > y && $0.frame.height > 120 && $0.frame.width < 180
            }
        }
        let first = try XCTUnwrap(posters().first?.label)

        corner.withOffset(CGVector(dx: 340, dy: y))
            .press(forDuration: 0.02, thenDragTo: corner.withOffset(CGVector(dx: 90, dy: y)), withVelocity: 5000, thenHoldForDuration: 0)
        Thread.sleep(forTimeInterval: 3)

        // A poster ends its tile, so the next tile starts a gap (12) after it.
        let landed = posters()
        XCTAssertFalse(landed.contains { $0.label == first }, "the flick was held near the start")
        let starts = landed.map { $0.frame.maxX + 12 }
        XCTAssertTrue(starts.contains { abs($0 - head.frame.minX) < 1.5 }, "no tile on the margin (\(head.frame.minX)): \(starts)")
    }
}
