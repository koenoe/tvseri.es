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
}
