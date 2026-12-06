import XCTest

/// The Spotlight holds its slide while a slide's series page is open, so
/// the zoom back lands where it left, and moves on by itself again once
/// Home shows (DESIGN.md, Motion: the hold from the tap until Home shows).
final class SpotlightHoldTests: XCTestCase {
    override func setUp() {
        continueAfterFailure = false
    }

    @MainActor
    func testTheDeckHoldsDuringAPushAndMovesOnAfterBack() {
        XCUIDevice.shared.orientation = .portrait
        let app = XCUIApplication()
        app.launchArguments = ["-TVSDemo", "signedOut"]
        app.launch()
        let dots = app.pageIndicators.firstMatch
        XCTAssertTrue(dots.waitForExistence(timeout: 20), "no page control on the Spotlight")

        app.coordinate(withNormalizedOffset: CGVector(dx: 0.45, dy: 0.2)).tap()
        let page = app.buttons.matching(NSPredicate(format: "label BEGINSWITH %@", "More actions for")).firstMatch
        XCTAssertTrue(page.waitForExistence(timeout: 20), "the slide didn't open its series")
        // Longer than the deck's 7 s: it must not have moved underneath.
        sleep(9)
        app.coordinate(withNormalizedOffset: CGVector(dx: 0.005, dy: 0.5))
            .press(forDuration: 0.05, thenDragTo: app.coordinate(withNormalizedOffset: CGVector(dx: 0.9, dy: 0.5)))
        XCTAssertTrue(dots.waitForExistence(timeout: 10))
        let back = dots.value as? String
        XCTAssertEqual(back?.hasPrefix("page 1"), true, "the deck moved while the series was open: \(back ?? "nil")")

        // Home shows again: the deck moves on by itself within its 7 s.
        let moved = NSPredicate { _, _ in (dots.value as? String) != back }
        let expectation = XCTNSPredicateExpectation(predicate: moved, object: nil)
        XCTAssertEqual(XCTWaiter().wait(for: [expectation], timeout: 12), .completed, "the deck stayed held after Back")
    }
}
