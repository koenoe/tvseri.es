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
            XCUIDevice.shared.orientation = .portrait
            let app = XCUIApplication()
            app.launchArguments = ["-TVSDemo", "signedIn"]
            app.launch()
            if orientation == .landscapeLeft { try turnWide(app) }
            XCTAssertTrue(app.buttons["Library"].waitForExistence(timeout: 30))
            app.buttons["Library"].tap()
            let gear = app.buttons["Settings"]
            XCTAssertTrue(gear.waitForExistence(timeout: 10))
            gear.tap()
            let close = app.buttons["Close"].firstMatch
            XCTAssertTrue(close.waitForExistence(timeout: 10))
            sleep(1)
            // The leading half of the sheet's bar: before its centred title.
            // The sheet's bar isn't exposed as a NavigationBar (iOS 27).
            let title = app.staticTexts["Settings"].firstMatch
            XCTAssertTrue(title.exists)
            XCTAssertLessThan(close.frame.midX, title.frame.midX, "Close isn't on the leading side (\(pose))")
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
