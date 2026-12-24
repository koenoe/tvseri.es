import XCTest

/// The demo stack's three starts (Debug's `-TVSDemo`, no network).
enum DemoStart: String {
    case signedOut, signedIn, update
}

/// The steps every journey takes.
extension XCTestCase {
    /// The app on the demo stack, once `tab` is there when one is named.
    @MainActor
    func launchDemo(_ start: DemoStart, _ arguments: [String] = [], tab: String? = nil) -> XCUIApplication {
        let app = XCUIApplication()
        app.launchArguments = ["-TVSDemo", start.rawValue] + arguments
        app.launch()
        if let tab {
            XCTAssertTrue(app.buttons[tab].firstMatch.waitForExistence(timeout: 30), "no \(tab) tab")
        }
        return app
    }

    /// Back as the edge swipe, finished: the vertical bar's Back has no
    /// stable label.
    @MainActor
    func swipeBack(_ app: XCUIApplication) {
        app.coordinate(withNormalizedOffset: CGVector(dx: 0.005, dy: 0.5))
            .press(forDuration: 0.05, thenDragTo: app.coordinate(withNormalizedOffset: CGVector(dx: 0.9, dy: 0.5)))
    }

    /// Keeps the screen as an attachment, and as `name`.png in `SNAPSHOT_DIR`
    /// (`TEST_RUNNER_SNAPSHOT_DIR` through xcodebuild) when that's set.
    @MainActor
    @discardableResult
    func shoot(_ name: String) -> XCUIScreenshot {
        let shot = XCUIScreen.main.screenshot()
        let attachment = XCTAttachment(screenshot: shot)
        attachment.name = name
        attachment.lifetime = .keepAlways
        add(attachment)
        if let folder = ProcessInfo.processInfo.environment["SNAPSHOT_DIR"] {
            let folder = URL(filePath: folder)
            try? FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
            try? shot.pngRepresentation.write(to: folder.appending(path: "\(name).png"))
        }
        return shot
    }

    /// Signed in as alex, from your Library's Circle to mara's Library.
    /// Gives where her row sat in your Circle.
    @MainActor
    @discardableResult
    func openMara(in app: XCUIApplication) -> CGRect {
        let library = app.buttons["Library"].firstMatch
        // A tap while launch settles can be lost: tap until it's chosen.
        for _ in 0..<3 where !library.isSelected {
            library.tap()
            _ = library.wait(for: \.isSelected, toEqual: true, timeout: 3)
        }
        app.openLibraryRow("Circle")
        let mara = maraRow(in: app)
        XCTAssertTrue(mara.waitForExistence(timeout: 10), "mara isn't in your Circle")
        let row = mara.frame
        mara.tap()
        XCTAssertTrue(app.buttons["BackButton"].firstMatch.waitForExistence(timeout: 10), "mara's Library didn't open")
        return row
    }

    @MainActor
    func maraRow(in app: XCUIApplication) -> XCUIElement {
        app.buttons.containing(NSPredicate(format: "label CONTAINS[c] 'mara'")).firstMatch
    }
}
