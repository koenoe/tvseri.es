import XCTest

/// P0 (owner, 6 Dec, the Duo): from a series opened out of the Spotlight,
/// Read more went back to Home instead of opening Synopsis, and Home then
/// took no taps. From the Spotlight's slide, a Top Picks poster and the
/// Pick card, upright and on its side: Read more opens Synopsis, Close and
/// Back return to Home, and a poster there still opens its series. Each step
/// is shot into `SNAPSHOT_DIR` when the runner sets it.
final class ReadMoreTests: XCTestCase {
    override func setUp() {
        continueAfterFailure = true
    }

    @MainActor
    func testReadMoreOpensSynopsisAndHomeStillTakesTaps() throws {
        for (pose, orientation) in [("closed", UIDeviceOrientation.portrait), ("wide", .landscapeLeft)] {
            for entrance in ["spotlight", "poster", "pick"] {
                run(entrance: entrance, pose: pose, orientation: orientation)
            }
        }
    }

    @MainActor
    private func run(entrance: String, pose: String, orientation: UIDeviceOrientation) {
        let name = "readmore-\(entrance)-\(pose)"
        XCUIDevice.shared.orientation = orientation
        let app = XCUIApplication()
        app.launchArguments = ["-TVSDemo", "signedOut"]
        app.launch()
        defer { app.terminate() }
        guard app.buttons["Home"].waitForExistence(timeout: 30) else {
            return XCTFail("\(name): Home never showed")
        }
        let page = app.buttons.matching(NSPredicate(format: "label BEGINSWITH %@", "More actions for")).firstMatch

        switch entrance {
        case "spotlight":
            app.coordinate(withNormalizedOffset: CGVector(dx: 0.45, dy: 0.2)).tap()
        case "poster":
            let tile = app.buttons["VisionQuest"]
            for _ in 0..<5 where !tile.isHittable { app.swipeUp() }
            tile.tap()
        default:
            // The Pick card's art (a NavigationLink labelled with the series'
            // title) sits under its section's heading.
            let heading = app.staticTexts.matching(NSPredicate(format: "label CONTAINS %@", "Let us pick")).firstMatch
            for _ in 0..<8 where !(heading.exists && heading.isHittable) { app.swipeUp() }
            guard heading.exists else {
                shoot("\(name)-0-no-pick-card")
                return XCTFail("\(name): the Pick card never came into view")
            }
            let below = heading.frame.maxY + 120
            app.coordinate(withNormalizedOffset: .zero)
                .withOffset(CGVector(dx: heading.frame.minX + 80, dy: below))
                .tap()
        }
        guard page.waitForExistence(timeout: 20) else {
            shoot("\(name)-1-no-page")
            return XCTFail("\(name): the series page didn't open")
        }
        sleep(2)
        shoot("\(name)-1-page")

        let readMore = app.buttons["Read more"].firstMatch
        guard readMore.waitForExistence(timeout: 10) else {
            shoot("\(name)-2-no-read-more")
            return XCTFail("\(name): no Read more")
        }
        readMore.tap()
        let synopsis = app.staticTexts["Synopsis"].firstMatch
        let opened = synopsis.waitForExistence(timeout: 6)
        sleep(1)
        shoot("\(name)-2-after-read-more")
        XCTAssertTrue(opened, "\(name): Read more didn't open Synopsis")
        XCTAssertTrue(page.exists, "\(name): Read more left the series page")

        if opened {
            app.buttons["Close"].firstMatch.tap()
            sleep(1)
        }
        if page.exists {
            app.coordinate(withNormalizedOffset: CGVector(dx: 0.005, dy: 0.5))
                .press(forDuration: 0.05, thenDragTo: app.coordinate(withNormalizedOffset: CGVector(dx: 0.9, dy: 0.5)))
        }
        sleep(2)
        shoot("\(name)-3-home")

        // Home must still take taps: a poster opens its series.
        let tile = app.buttons["VisionQuest"]
        for _ in 0..<5 where !tile.isHittable { app.swipeUp() }
        tile.tap()
        let reopened = page.waitForExistence(timeout: 10)
        shoot("\(name)-4-poster-after")
        XCTAssertTrue(reopened, "\(name): Home took no taps after Read more")
    }

    @MainActor
    private func shoot(_ name: String) {
        let shot = XCUIScreen.main.screenshot()
        let attachment = XCTAttachment(screenshot: shot)
        attachment.name = name
        attachment.lifetime = .keepAlways
        add(attachment)
        if let folder = ProcessInfo.processInfo.environment["SNAPSHOT_DIR"] {
            try? shot.pngRepresentation.write(to: URL(filePath: folder).appending(path: "\(name).png"))
        }
    }
}
