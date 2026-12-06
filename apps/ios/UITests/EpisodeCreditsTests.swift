import XCTest

/// The owner's finding (6 Dec): the episode sheet's credits didn't scroll.
/// Tulsa King S04E01 (the demo answers) has 27 credited people, more than
/// the credits box holds. The roll moves the list by itself, so a first drag
/// stops it, the list must then stay put without a finger, and a second drag
/// must move it: Sylvester Stallone's row (the first of Starring) rises.
final class EpisodeCreditsTests: XCTestCase {
    override func setUp() {
        continueAfterFailure = false
    }

    @MainActor
    func testAFingerScrollsTheEpisodeCredits() {
        let app = XCUIApplication()
        app.launchArguments = ["-TVSDemo", "signedOut", "-TVSOpenSeries", "153312", "-TVSOpenEpisode", "4:1"]
        app.launch()

        let credits = app.descendants(matching: .any)["episode-credits"].firstMatch
        XCTAssertTrue(credits.waitForExistence(timeout: 15), "the episode sheet never showed its credits")
        let stallone = credits.descendants(matching: .any)["credit-person-16483"].firstMatch
        XCTAssertTrue(stallone.waitForExistence(timeout: 5), "Sylvester Stallone isn't in the credits")

        drag(credits)
        let stopped = settledFrame(of: stallone)
        Thread.sleep(forTimeInterval: 1.5)
        XCTAssertEqual(stallone.frame.minY, stopped.minY, accuracy: 1, "the credits kept rolling after a touch")

        drag(credits)
        let moved = settledFrame(of: stallone)
        XCTAssertLessThan(moved.minY, stopped.minY - 40, "a drag didn't scroll the credits")
    }

    /// A slow drag up over the middle of the box, held at the end so it
    /// doesn't fling to the list's end.
    @MainActor
    private func drag(_ element: XCUIElement) {
        let from = element.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.75))
        let to = element.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.35))
        from.press(forDuration: 0.1, thenDragTo: to, withVelocity: .slow, thenHoldForDuration: 0.3)
    }

    /// The element's frame once the scroll view has come to rest.
    @MainActor
    private func settledFrame(of element: XCUIElement) -> CGRect {
        Thread.sleep(forTimeInterval: 1)
        return element.frame
    }
}
