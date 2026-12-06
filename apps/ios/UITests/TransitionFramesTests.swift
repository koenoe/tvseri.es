import XCTest

/// Frames from the middle of the series push (DESIGN.md, Motion): Core
/// Animation runs at a tenth of its speed (`-TVSSlowAnimations`), so the
/// screenshots taken right after a tap catch the zoom from a Top Picks
/// poster and from the Spotlight's slide, and the pop back. Upright (closed)
/// and on its side (the wide pose). Saved as attachments and, when the
/// runner sets `SNAPSHOT_DIR`, as PNGs beside the pose snapshots.
final class TransitionFramesTests: XCTestCase {
    override func setUp() {
        continueAfterFailure = false
    }

    @MainActor
    func testTheZoomFromAPosterAndFromTheSpotlight() throws {
        for (pose, orientation) in [("closed", UIDeviceOrientation.portrait), ("wide", .landscapeLeft)] {
            XCUIDevice.shared.orientation = orientation
            let app = XCUIApplication()
            app.launchArguments = ["-TVSDemo", "signedOut", "-TVSSlowAnimations"]
            app.launch()
            XCTAssertTrue(app.buttons["Home"].waitForExistence(timeout: 20))

            // The Spotlight's slide: its whole art is the zoom's source.
            let slide = app.coordinate(withNormalizedOffset: CGVector(dx: 0.45, dy: 0.3))
            slide.tap()
            try burst("push-spotlight-\(pose)", app: app)
            XCTAssertTrue(app.buttons["More actions for The Bear"].waitForExistence(timeout: 20))
            app.navigationBars.buttons.element(boundBy: 0).tap()
            try burst("pop-spotlight-\(pose)", app: app)
            XCTAssertTrue(app.buttons["Home"].waitForExistence(timeout: 20))

            let tile = app.buttons["VisionQuest"]
            for _ in 0..<5 where !tile.isHittable {
                app.swipeUp()
            }
            XCTAssertTrue(tile.isHittable, "the Top Picks poster never came into view")
            tile.tap()
            try burst("push-poster-\(pose)", app: app)
            XCTAssertTrue(app.buttons["More actions for The Bear"].waitForExistence(timeout: 20))
            app.terminate()
        }
    }

    /// Five screenshots as fast as XCUITest takes them: at a tenth of the
    /// speed they spread over the transition.
    @MainActor
    private func burst(_ name: String, app: XCUIApplication) throws {
        for index in 1...5 {
            try save(XCUIScreen.main.screenshot(), as: "\(name)-\(index)-sim")
        }
    }

    private func save(_ screenshot: XCUIScreenshot, as name: String) throws {
        let attachment = XCTAttachment(screenshot: screenshot)
        attachment.name = name
        attachment.lifetime = .keepAlways
        add(attachment)
        if let folder = ProcessInfo.processInfo.environment["SNAPSHOT_DIR"] {
            try screenshot.pngRepresentation.write(to: URL(filePath: folder).appending(path: "\(name).png"))
        }
    }
}
