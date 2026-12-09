import XCTest

/// Holds the signature gestures still while the app records its own frames
/// (Debug's `-TVSRecordFrames`, into its Documents/frames): the Spotlight
/// halfway between two slides, and the series hero pulled past the top.
/// Runs only with `CAPTURE_MOTION` set (`TEST_RUNNER_CAPTURE_MOTION`).
final class MotionCaptureTests: XCTestCase {
    @MainActor
    func testHoldTheSignatureGestures() throws {
        try XCTSkipUnless(ProcessInfo.processInfo.environment["CAPTURE_MOTION"] != nil, "capture only")
        let app = XCUIApplication()
        app.launchArguments = ["-TVSDemo", "signedOut", "-TVSRecordFrames"]
        app.launch()
        XCTAssertTrue(app.buttons["Home"].waitForExistence(timeout: 10))
        sleep(3)

        // Half a slide to the left, held for 6 s.
        let slide = app.coordinate(withNormalizedOffset: CGVector(dx: 0.7, dy: 0.35))
        slide.press(forDuration: 0.05, thenDragTo: slide.withOffset(CGVector(dx: -150, dy: 0)), withVelocity: .slow, thenHoldForDuration: 6)
        sleep(2)

        // A series, then its hero pulled down 220 pt, held for 6 s.
        let tile = app.buttons["VisionQuest"]
        for _ in 0..<4 where !tile.isHittable { app.swipeUp() }
        tile.tap()
        XCTAssertTrue(app.buttons["More actions for The Bear"].waitForExistence(timeout: 10))
        sleep(3)
        let top = app.coordinate(withNormalizedOffset: CGVector(dx: 0.4, dy: 0.25))
        top.press(forDuration: 0.05, thenDragTo: top.withOffset(CGVector(dx: 0, dy: 220)), withVelocity: .slow, thenHoldForDuration: 6)
        sleep(1)
    }

    /// The Seen-before card folding away on "Not now", for a screen recording
    /// (`simctl io recordVideo`): held still 4 s before and 3 s after the tap.
    @MainActor
    func testFoldTheSeenBeforeCard() throws {
        try XCTSkipUnless(ProcessInfo.processInfo.environment["CAPTURE_MOTION"] != nil, "capture only")
        let app = XCUIApplication()
        // Tulsa King signed out asks; the argument domain wins over the
        // last run's dismissal.
        app.launchArguments = ["-TVSDemo", "signedOut", "-TVSOpenSeries", "153312", "-promptDismissed", "0"]
        app.launch()
        let notNow = app.buttons["Not now"]
        XCTAssertTrue(notNow.waitForExistence(timeout: 15))
        sleep(4)
        notNow.tap()
        sleep(3)
        XCTAssertFalse(notNow.exists)
    }
}
