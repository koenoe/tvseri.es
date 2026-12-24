import XCTest

/// P0 (owner, 6 Dec, the Duo): from a series opened out of the Spotlight,
/// Read more went back to Home instead of opening Synopsis, and Home then
/// took no taps. From the Spotlight's slide, a Top Picks poster and the
/// Pick card, upright and on its side: Read more opens Synopsis, Close and
/// Back return to Home, and a poster there still opens its series.
final class ReadMoreTests: XCTestCase {
    override func setUp() {
        continueAfterFailure = true
    }

    @MainActor
    func testReadMoreOpensSynopsisAndHomeStillTakesTaps() throws {
        for entrance in ["spotlight", "poster", "pick"] { try run(entrance: entrance, wide: false) }
    }

    @MainActor
    func testReadMoreOpensSynopsisAndHomeStillTakesTapsOpenWide() throws {
        for entrance in ["spotlight", "poster", "pick"] { try run(entrance: entrance, wide: true) }
    }

    @MainActor
    private func run(entrance: String, wide: Bool) throws {
        let name = "readmore-\(entrance)-\(wide ? "wide" : "closed")"
        XCUIDevice.shared.orientation = .portrait
        let app = launchDemo(.signedOut)
        defer { app.terminate() }
        if wide { try turnWide(app) }
        guard app.buttons["Home"].waitForExistence(timeout: 30) else {
            return XCTFail("\(name): Home never showed")
        }
        let page = app.buttons.matching(NSPredicate(format: "label BEGINSWITH %@", "More actions for")).firstMatch

        switch entrance {
        case "spotlight":
            app.coordinate(withNormalizedOffset: CGVector(dx: 0.45, dy: 0.2)).tap()
        case "poster":
            let tile = app.buttons["VisionQuest"]
            tile.scrollOnScreen(in: app)
            tile.tap()
        default:
            // The Pick card's result: Home's title link (`pick-one`).
            let card = app.buttons["pick-one"].firstMatch
            card.scrollOnScreen(in: app)
            guard card.exists else {
                shoot("\(name)-0-no-pick-card")
                return XCTFail("\(name): the Pick card never came into view")
            }
            card.tap()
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
            swipeBack(app)
        }
        sleep(2)
        shoot("\(name)-3-home")

        // Home must still take taps: a poster opens its series.
        let tile = app.buttons["VisionQuest"]
        tile.scrollOnScreen(in: app)
        tile.tap()
        let reopened = page.waitForExistence(timeout: 10)
        shoot("\(name)-4-poster-after")
        XCTAssertTrue(reopened, "\(name): Home took no taps after Read more")
    }
}
