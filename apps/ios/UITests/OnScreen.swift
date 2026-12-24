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

    /// Scrolls `app` until the element's whole frame is in the window, at
    /// most `steps` drags, and says whether it is.
    ///
    /// Each drag moves the element's middle towards the window's (at most
    /// half a window at a time) and holds before lifting, so the page never
    /// glides on: a fling (`swipeUp`) carried a tile that started just below
    /// the fold past the top before it settled, and the next fling only took
    /// it further away. The drag runs down the leading margin, clear of the
    /// rows' tiles and the side bar.
    @MainActor
    @discardableResult
    func scrollOnScreen(in app: XCUIApplication, steps: Int = 10) -> Bool {
        let window = app.windows.firstMatch.frame
        let reach = window.height / 2
        for _ in 0..<steps where !isOnScreen(in: app) {
            // Not built yet (a lazy row further down): scroll on by the most.
            let distance = exists && !frame.isEmpty ? frame.midY - window.midY : reach
            let step = min(max(distance, -reach), reach)
            let origin = app.coordinate(withNormalizedOffset: .zero)
            let start = origin.withOffset(CGVector(dx: 16, dy: window.height / 2 + step / 2))
            let end = origin.withOffset(CGVector(dx: 16, dy: window.height / 2 - step / 2))
            start.press(forDuration: 0.05, thenDragTo: end, withVelocity: .default, thenHoldForDuration: 0.3)
            settle()
        }
        return isOnScreen(in: app)
    }

    /// The element's frame against the window's, for a failure message.
    @MainActor
    func placement(in app: XCUIApplication) -> String {
        let window = app.windows.firstMatch.frame
        return exists ? "frame \(frame) in window \(window)" : "not in the tree (window \(window))"
    }

    /// Waits for the page to stop moving: a touch on a row still gliding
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
    /// it were wide. Upright again after the test, for the next one.
    @MainActor
    func turnWide(_ app: XCUIApplication) throws {
        addTeardownBlock { @MainActor in XCUIDevice.shared.orientation = .portrait }
        XCUIDevice.shared.orientation = .landscapeLeft
        let window = app.windows.firstMatch
        for _ in 0..<10 where window.frame.width <= window.frame.height {
            usleep(500_000)
        }
        guard window.frame.width > window.frame.height else {
            throw XCTSkip("this simulator keeps the window upright on its side (\(window.frame.size))")
        }
    }
}
