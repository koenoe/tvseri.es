import XCTest

/// Settings with its Close where the boards draw it (trailing) and where
/// Apple places a custom Close (`.cancellationAction`, `-TVSCloseCancellation`),
/// upright and on its side, for the owner to compare on iOS 27. Writes PNGs
/// to `SNAPSHOT_DIR` when the runner sets it.
final class ClosePlacementTests: XCTestCase {
    override func setUp() {
        continueAfterFailure = false
    }

    @MainActor
    func testSettingsCloseInBothPlacements() throws {
        for (placement, arguments) in [("trailing", [String]()), ("cancellation", ["-TVSCloseCancellation"])] {
            for (pose, orientation) in [("closed", UIDeviceOrientation.portrait), ("wide", .landscapeLeft)] {
                XCUIDevice.shared.orientation = orientation
                let app = XCUIApplication()
                app.launchArguments = ["-TVSDemo", "signedIn"] + arguments
                app.launch()
                XCTAssertTrue(app.buttons["You"].waitForExistence(timeout: 30))
                app.buttons["You"].tap()
                let gear = app.buttons["Settings"]
                XCTAssertTrue(gear.waitForExistence(timeout: 10))
                gear.tap()
                XCTAssertTrue(app.buttons["Close"].firstMatch.waitForExistence(timeout: 10))
                sleep(1)
                let shot = XCUIScreen.main.screenshot()
                let attachment = XCTAttachment(screenshot: shot)
                attachment.name = "close-\(placement)-\(pose)"
                attachment.lifetime = .keepAlways
                add(attachment)
                if let folder = ProcessInfo.processInfo.environment["SNAPSHOT_DIR"] {
                    try shot.pngRepresentation.write(to: URL(filePath: folder).appending(path: "close-\(placement)-\(pose).png"))
                }
                app.terminate()
            }
        }
    }
}
