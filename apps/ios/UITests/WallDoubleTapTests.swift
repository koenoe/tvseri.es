import XCTest

/// The press gate on the wall's Next up pill (`PressGate`, the web's
/// `show-wall.spec.ts` "Next up: a double-click / tap while out marks one
/// episode, not the next one too"): the pill redraws for the next episode
/// in the same spot the moment it's pressed, so a second tap there must not
/// mark that one too. The demo holds this series' mark write out for 10 s
/// (then fails it, taking the mark back), so each check runs while the
/// first write is out.
final class WallDoubleTapTests: XCTestCase {
    override func setUp() {
        continueAfterFailure = false
    }

    @MainActor
    func testADoubleTapOnNextUpMarksOneEpisode() throws {
        let (app, pill) = try openNextUp()
        pill.doubleTap()
        try expectOneMarked(in: app)
    }

    @MainActor
    func testATapWhereNextUpWasWhileItsWriteIsOutPressesNothing() throws {
        let (app, pill) = try openNextUp()
        // On the screen, not the pill: the pill is E06's after the first tap.
        let spot = app.coordinate(withNormalizedOffset: .zero)
            .withOffset(CGVector(dx: pill.frame.midX, dy: pill.frame.midY))
        spot.tap()
        // Past the system's double-tap interval: a single tap of its own.
        Thread.sleep(forTimeInterval: 0.6)
        spot.tap()
        try expectOneMarked(in: app)
    }

    @MainActor
    private func openNextUp() throws -> (XCUIApplication, XCUIElement) {
        XCUIDevice.shared.orientation = .portrait
        let app = XCUIApplication()
        app.launchArguments = ["-TVSDemo", "signedIn", "-TVSOpenSeries", "900093"]
        app.launch()
        let pill = app.switches.matching(NSPredicate(format: "label BEGINSWITH %@", "Mark S03E05 watched")).firstMatch
        // `DemoOutage.lateMarkFailure`: The Bear with Next up on S03E05.
        XCTAssertTrue(pill.waitForExistence(timeout: 15), "The Bear's Next up pill never came")
        XCTAssertTrue(pill.scrollOnScreen(in: app), "the Next up pill never came into view: \(pill.placement(in: app))")
        return (app, pill)
    }

    /// E05 marked, Next up on E06, and not on E07.
    @MainActor
    private func expectOneMarked(in app: XCUIApplication) throws {
        let next = app.switches.matching(NSPredicate(format: "label BEGINSWITH %@", "Mark S03E06 watched")).firstMatch
        let landed = next.waitForExistence(timeout: 4)
        let seen = app.switches.allElementsBoundByIndex.map(\.label).filter { $0.contains("S03") }
        XCTAssertTrue(landed, "Next up isn't on S03E06: the first tap never landed, or a second marked S03E06 too: \(seen)")
        let past = app.switches.matching(NSPredicate(format: "label BEGINSWITH %@", "Mark S03E07 watched")).firstMatch
        XCTAssertFalse(past.exists, "the second tap marked S03E06 too")
    }
}
