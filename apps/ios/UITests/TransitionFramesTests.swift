import XCTest

/// Frames from the middle of the series push (DESIGN.md, Motion): Core
/// Animation runs at a tenth of its speed (`-TVSSlowAnimations`) and the app
/// records its own window every 0.1 s (`-TVSRecordFrames` into `FRAMES_DIR`),
/// through the zoom from the Spotlight's slide and from a Top Picks poster,
/// and the pop back. Upright (closed) and on its side (the wide pose). Runs
/// only on the review runner, which sets `SNAPSHOT_DIR`.
final class TransitionFramesTests: XCTestCase {
    override func setUp() {
        continueAfterFailure = false
    }

    @MainActor
    func testTheZoomFromTheSpotlightAndFromAPoster() throws {
        let folder = try XCTUnwrap(ProcessInfo.processInfo.environment["SNAPSHOT_DIR"], "frames only on the review runner")
        for (pose, orientation) in [("closed", UIDeviceOrientation.portrait), ("wide", .landscapeLeft)] {
            for entrance in ["spotlight", "poster"] {
                XCUIDevice.shared.orientation = orientation
                let frames = "\(folder)/frames-\(entrance)-\(pose)"
                try FileManager.default.createDirectory(atPath: frames, withIntermediateDirectories: true)
                let app = XCUIApplication()
                app.launchArguments = ["-TVSDemo", "signedOut", "-TVSSlowAnimations", "-TVSRecordFrames"]
                app.launchEnvironment["FRAMES_DIR"] = frames
                app.launch()
                XCTAssertTrue(app.buttons["Home"].waitForExistence(timeout: 30))

                if entrance == "spotlight" {
                    // The slide's art, above its words: the whole slide is the zoom's source.
                    app.coordinate(withNormalizedOffset: CGVector(dx: 0.45, dy: 0.25)).tap()
                } else {
                    let tile = app.buttons["VisionQuest"]
                    for _ in 0..<5 where !tile.isHittable {
                        app.swipeUp()
                    }
                    XCTAssertTrue(tile.isHittable, "the Top Picks poster never came into view")
                    tile.tap()
                }
                let page = app.buttons["More actions for The Bear"]
                XCTAssertTrue(page.waitForExistence(timeout: 30), "the series page didn't open from the \(entrance) (\(pose))")
                attach(app, "\(entrance)-\(pose)-opened")
                back(in: app)
                XCTAssertTrue(app.buttons["Home"].waitForExistence(timeout: 30))
                // Let the pop finish on the recording.
                sleep(4)
                app.terminate()
            }
        }
    }

    /// Back: the navigation bar's first button, or the vertical bar's Back.
    @MainActor
    private func back(in app: XCUIApplication) {
        let back = app.buttons["Back"].firstMatch
        if back.exists, back.isHittable {
            back.tap()
        } else {
            app.navigationBars.buttons.element(boundBy: 0).tap()
        }
    }

    @MainActor
    private func attach(_ app: XCUIApplication, _ name: String) {
        let attachment = XCTAttachment(screenshot: XCUIScreen.main.screenshot())
        attachment.name = name
        attachment.lifetime = .keepAlways
        add(attachment)
    }
}
