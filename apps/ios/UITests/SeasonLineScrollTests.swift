import XCTest

/// Scrolling the series page never marks on the season line (owner, 12 Dec:
/// episodes marked by accident while he scrolled). Real touches on the
/// line's segments: diagonal drags at many angles and a slow scroll that
/// start on it leave every mark as it was; a deliberate tap still marks and
/// a level drag still paints a run. The demo holds The Bear's mark writes
/// out for 10 s (`DemoOutage.lateMarkFailure`), so a mark shows on the line
/// before it's taken back. A tap that stops a fling can't be placed on the
/// line here (the glide decides where it lands): `SeasonLineGestureTests`
/// holds its rule, the device the rest.
final class SeasonLineScrollTests: XCTestCase {
    override func setUp() {
        continueAfterFailure = true
    }

    @MainActor
    func testScrollsThatStartOnTheLineNeverMarkAndTapsAndPaintsStillDo() throws {
        XCUIDevice.shared.orientation = .portrait
        let app = XCUIApplication()
        app.launchArguments = ["-TVSDemo", "signedIn", "-TVSOpenSeries", "900093"]
        app.launch()
        let first = segments(in: app).firstMatch
        XCTAssertTrue(first.waitForExistence(timeout: 15), "The Bear's season line never came")

        // Steep and shallow diagonals both ways, each starting on the line:
        // every one is a scroll, never a paint (painting starts within 20°
        // of level).
        for degrees in [28.0, 35, 45, 55, 65, 80] {
            for down in [false, true] {
                try check("a \(Int(degrees))° drag \(down ? "down" : "up")", in: app) { line in
                    let radians = degrees * .pi / 180
                    let length = 90.0
                    let dx = cos(radians) * length
                    let dy = sin(radians) * length * (down ? 1 : -1)
                    let start = self.point(in: app, x: line.minX + line.width * 0.3, y: line.midY)
                    start.press(forDuration: 0.05, thenDragTo: start.withOffset(CGVector(dx: dx, dy: dy)), withVelocity: .default, thenHoldForDuration: 0.1)
                }
            }
        }
        // A slow scroll whose finger starts on a segment and lifts still.
        try check("a slow scroll", in: app) { line in
            let start = self.point(in: app, x: line.midX, y: line.midY)
            start.press(forDuration: 0.05, thenDragTo: start.withOffset(CGVector(dx: 0, dy: -140)), withVelocity: 120, thenHoldForDuration: 0.4)
        }
        // A fling that starts on the line.
        try check("a fling", in: app) { line in
            let start = self.point(in: app, x: line.midX, y: line.midY)
            start.press(forDuration: 0.02, thenDragTo: start.withOffset(CGVector(dx: 6, dy: -160)), withVelocity: .fast, thenHoldForDuration: 0)
        }

        // A level drag from an open segment paints the run it crosses.
        let lineStart = segments(in: app).firstMatch
        XCTAssertTrue(lineStart.scrollOnScreen(in: app), "the line never came back into view")
        lineStart.settle()
        let all = segments(in: app).allElementsBoundByIndex
        if let index = all.firstIndex(where: { $0.label.hasSuffix("Not watched") }), index + 2 < all.count {
            let from = all[index].frame, to = all[index + 2].frame
            let before = all.map(\.label)
            point(in: app, x: from.midX, y: from.midY)
                .press(forDuration: 0.05, thenDragTo: point(in: app, x: to.midX, y: to.midY + 2), withVelocity: .default, thenHoldForDuration: 0.2)
            usleep(800_000)
            let after = segments(in: app).allElementsBoundByIndex.map(\.label)
            let painted = zip(before, after).filter { $0 != $1 && $1.hasSuffix("Watched") }
            XCTAssertFalse(painted.isEmpty, "a level drag across \(before[index]) and on painted nothing")
            usleep(10_000_000)
        } else {
            XCTFail("no open run of three on the line to paint")
        }

        // Deliberate taps on two open segments in quick succession both
        // mark at once: the first mark's redraw (and any scroll it restores)
        // never eats the second.
        XCTAssertTrue(lineStart.scrollOnScreen(in: app), "the line never came back into view")
        lineStart.settle()
        let open = segments(in: app).matching(NSPredicate(format: "label ENDSWITH %@", "Not watched")).allElementsBoundByIndex
        XCTAssertTrue(open.count >= 2, "fewer than two open episodes on the line to tap")
        guard open.count >= 2 else { return }
        let picks = [open[0], open[open.count - 1]].map { (code: String($0.label.prefix { $0 != " " }), frame: $0.frame) }
        for pick in picks {
            point(in: app, x: pick.frame.midX, y: pick.frame.midY).tap()
            usleep(400_000)
        }
        for pick in picks {
            let marked = segments(in: app).matching(NSPredicate(format: "label BEGINSWITH %@ AND label ENDSWITH %@", pick.code, "Watched")).firstMatch
            XCTAssertTrue(marked.waitForExistence(timeout: 2), "a deliberate tap on \(pick.code) didn't mark it")
        }
    }

    // MARK: - Helpers

    /// The line's segments: its buttons labelled "S01E02 · Title · state".
    @MainActor
    private func segments(in app: XCUIApplication) -> XCUIElementQuery {
        app.buttons.matching(NSPredicate(format: "label MATCHES %@", "^S[0-9]+E[0-9]+ · .* · (Watched|Watched · no date|Skipped|Next up|Not watched)$"))
    }

    @MainActor
    private func point(in app: XCUIApplication, x: CGFloat, y: CGFloat) -> XCUICoordinate {
        app.coordinate(withNormalizedOffset: .zero).withOffset(CGVector(dx: x, dy: y))
    }

    /// Brings the line into view, runs `path` on it and checks no segment's
    /// state changed. A path that marked waits out the demo's take-back, so
    /// the next starts clean.
    @MainActor
    private func check(_ name: String, in app: XCUIApplication, path: (CGRect) -> Void) throws {
        let first = segments(in: app).firstMatch
        XCTAssertTrue(first.scrollOnScreen(in: app), "\(name): the line never came into view")
        first.settle()
        let before = segments(in: app).allElementsBoundByIndex.map(\.label)
        let all = segments(in: app).allElementsBoundByIndex
        guard let last = all.last else { return XCTFail("\(name): no segments") }
        let line = first.frame.union(last.frame)
        path(line)
        usleep(1_200_000)
        let after = segments(in: app).allElementsBoundByIndex.map(\.label)
        let changed = zip(before, after).filter { $0 != $1 }
        XCTAssertTrue(changed.isEmpty, "\(name) marked: \(changed)")
        if !changed.isEmpty { usleep(10_000_000) }
    }
}
