import XCTest

/// Frames from the middle of the series push (DESIGN.md, Motion): the review
/// runner slows the simulator's animations tenfold for this suite (the
/// Simulator's Slow Animations, `UIAnimationDragCoefficient`), so screenshots
/// of the screen taken straight after a tap catch the zoom from the
/// Spotlight's slide and from a Top Picks poster, and the pop back. Upright
/// (closed) and on its side (the wide pose). Runs only on the review runner,
/// which sets `SNAPSHOT_DIR`.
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
                let app = XCUIApplication()
                app.launchArguments = ["-TVSDemo", "signedOut"]
                app.launch()
                XCTAssertTrue(app.buttons["Home"].waitForExistence(timeout: 60))
                // A slide opens its own series (the demo answers with its art and title).
                let page = app.buttons.matching(NSPredicate(format: "label BEGINSWITH %@", "More actions for")).firstMatch

                if entrance == "spotlight" {
                    // The slide's art, above its words: the whole slide is the zoom's source.
                    app.coordinate(withNormalizedOffset: CGVector(dx: 0.45, dy: 0.2)).tap()
                } else {
                    let tile = app.buttons["VisionQuest"]
                    for _ in 0..<5 where !tile.isHittable {
                        app.swipeUp()
                    }
                    XCTAssertTrue(tile.isHittable, "the Top Picks poster never came into view")
                    tile.tap()
                }
                try burst(folder, "push-\(entrance)-\(pose)")
                XCTAssertTrue(page.waitForExistence(timeout: 60), "the series page didn't open from the \(entrance) (\(pose))")

                // Back as the edge swipe: the vertical bar's Back has no
                // stable label to find.
                let start = app.coordinate(withNormalizedOffset: CGVector(dx: 0.005, dy: 0.5))
                start.press(forDuration: 0.05, thenDragTo: app.coordinate(withNormalizedOffset: CGVector(dx: 0.9, dy: 0.5)))
                try burst(folder, "pop-\(entrance)-\(pose)")
                app.terminate()
            }
        }
    }

    /// Eight screenshots of the screen as fast as XCUITest takes them; at a
    /// tenth of the speed they spread over the transition.
    @MainActor
    private func burst(_ folder: String, _ name: String) throws {
        for index in 1...8 {
            let shot = XCUIScreen.main.screenshot()
            try shot.pngRepresentation.write(to: URL(filePath: folder).appending(path: "\(name)-\(index).png"))
            if index == 4 {
                let attachment = XCTAttachment(screenshot: shot)
                attachment.name = "\(name)-mid"
                attachment.lifetime = .keepAlways
                add(attachment)
            }
        }
    }
}
