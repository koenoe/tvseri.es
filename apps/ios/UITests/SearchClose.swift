import XCTest

extension XCTestCase {
    /// Opens Search with the tab bar's circle, not ShellView's invisible
    /// ⌘K / ⌘F buttons, and gives its field.
    @MainActor
    func openSearch(in app: XCUIApplication, label: String = "") -> XCUIElement {
        let suffix = label.isEmpty ? "" : " (\(label))"
        let circle = app.buttons.matching(identifier: "Search").allElementsBoundByIndex.first { $0.frame.height >= 40 }
        XCTAssertNotNil(circle, "no Search circle in the tab bar\(suffix)")
        circle?.tap()
        let field = app.textFields["Search series and people"]
        XCTAssertTrue(field.waitForExistence(timeout: 5), "Search didn't open\(suffix)")
        return field
    }

    /// Closes Search with its card's Close circle, as a thumb does.
    @MainActor
    func closeIfOpen(_ field: XCUIElement, in app: XCUIApplication) {
        guard field.exists else { return }
        // The circle once it holds still on screen, tapped by its point:
        // with the software keyboard up XCUI calls the circle unhittable
        // ({-1, -1}) for as long as it waits, before the 10 Dec keyboard
        // change as after it, while a touch there still closes Search. Only
        // the circle and the card's plain white sit at that point, so the
        // field going away below proves the circle took it.
        let screen = app.windows.firstMatch.frame
        let deadline = Date.now.addingTimeInterval(5)
        var settled: XCUIElement?
        var last = CGRect.null
        while Date.now < deadline, settled == nil {
            let circle = app.buttons.matching(identifier: "Close search").allElementsBoundByIndex.first { $0.frame.width < 80 }
            let frame = circle?.frame ?? .null
            if let circle, frame == last, screen.contains(frame) {
                settled = circle
            }
            last = frame
            usleep(150_000)
        }
        guard let settled else { return XCTFail("the Close circle never held still on screen (last at \(last))") }
        settled.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.5)).tap()
        XCTAssertTrue(field.waitForNonExistence(timeout: 5), "the Close circle didn't close Search")
    }
}
