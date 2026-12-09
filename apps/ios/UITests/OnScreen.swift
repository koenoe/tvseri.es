import XCTest

/// Scrolling a tile into view, for every journey that opens a series from a
/// Home row.
///
/// `isHittable` can't say whether a tile is in view: on the iOS 27.2
/// simulator a Home tile mid-screen answers false and has no hit point
/// (the tab bar's `Toolbar` element spans the whole window), while real
/// touches reach it (an element tap still lands). A tile is in view when its
/// frame lies inside the window.
extension XCUIElement {
    /// The whole frame inside `app`'s window.
    @MainActor
    func isOnScreen(in app: XCUIApplication) -> Bool {
        guard exists, !frame.isEmpty else { return false }
        return app.windows.firstMatch.frame.contains(frame)
    }

    /// Swipes `app` up until the element is on screen, at most `swipes` times.
    @MainActor
    @discardableResult
    func swipeOnScreen(in app: XCUIApplication, swipes: Int = 5) -> Bool {
        for _ in 0..<swipes where !isOnScreen(in: app) {
            app.swipeUp()
        }
        settle()
        return isOnScreen(in: app)
    }

    /// Waits for a swipe's momentum to end: a touch on a row still gliding
    /// only stops it.
    @MainActor
    func settle() {
        var last = frame
        for _ in 0..<10 {
            usleep(300_000)
            let now = frame
            if now == last { return }
            last = now
        }
    }
}

extension XCTestCase {
    /// Turns the closed display on its side and waits for the wide pose
    /// (wider than tall). A simulator that keeps the window upright can't
    /// test the wide pose: the test is skipped, never run closed again as if
    /// it were wide.
    @MainActor
    func turnWide(_ app: XCUIApplication) throws {
        XCUIDevice.shared.orientation = .landscapeLeft
        let window = app.windows.firstMatch
        for _ in 0..<10 where window.frame.width <= window.frame.height {
            usleep(500_000)
        }
        guard window.frame.width > window.frame.height else {
            XCUIDevice.shared.orientation = .portrait
            throw XCTSkip("this simulator keeps the window upright on its side (\(window.frame.size))")
        }
    }
}
