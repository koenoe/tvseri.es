import XCTest

/// Settings' Close where the system places a `.cancellationAction`: the
/// leading top corner (Apple's HIG, Sheets; owner, 7 Dec), upright and on
/// its side. Writes PNGs to `SNAPSHOT_DIR` when the runner sets it.
final class ClosePlacementTests: XCTestCase {
    override func setUp() {
        continueAfterFailure = false
    }

    @MainActor
    func testSettingsCloseSitsOnTheLeadingSide() throws {
        for (pose, orientation) in [("closed", UIDeviceOrientation.portrait), ("wide", .landscapeLeft)] {
            XCUIDevice.shared.orientation = orientation
            let app = XCUIApplication()
            app.launchArguments = ["-TVSDemo", "signedIn"]
            app.launch()
            XCTAssertTrue(app.buttons["You"].waitForExistence(timeout: 30))
            app.buttons["You"].tap()
            let gear = app.buttons["Settings"]
            XCTAssertTrue(gear.waitForExistence(timeout: 10))
            gear.tap()
            let close = app.buttons["Close"].firstMatch
            XCTAssertTrue(close.waitForExistence(timeout: 10))
            sleep(1)
            // The leading half of the sheet's bar.
            let sheet = app.navigationBars.firstMatch.frame
            XCTAssertLessThan(close.frame.midX, sheet.midX, "Close isn't on the leading side (\(pose))")
            let shot = XCUIScreen.main.screenshot()
            let attachment = XCTAttachment(screenshot: shot)
            attachment.name = "close-leading-\(pose)"
            attachment.lifetime = .keepAlways
            add(attachment)
            if let folder = ProcessInfo.processInfo.environment["SNAPSHOT_DIR"] {
                try shot.pngRepresentation.write(to: URL(filePath: folder).appending(path: "close-leading-\(pose).png"))
            }
            app.terminate()
        }
    }
}
